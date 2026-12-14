// Rows arrive newest first. The balance at the time of a payment may differ
// from the current one even when the same amount was recorded twice.
export function paymentRows(plan) {
  let balance = plan.remaining;
  return plan.payments.map((entry) => {
    const after = balance;
    balance += entry.value;
    return { ...entry, before: balance, after };
  });
}

// One unresolved write per account on this device. Only store the arguments
// required by the existing read-only check endpoints. Never replay a write.
export function journal(storage, endpoint, user) {
  const key = "rass.record.v1." + user;
  const clear = () => storage.deleteItemAsync(key);
  async function read() {
    const raw = await storage.getItemAsync(key);
    if (!raw) return null;
    const item = JSON.parse(raw);
    if (item.endpoint !== endpoint) return null;
    return item;
  }
  async function send(op, args, api) {
    if (await read())
      throw Error("Сначала проверьте предыдущую запись. Откройте Rass заново.");
    const { shop, client, request, plan, value, months, total, first } = args;
    const details =
      op === "pay"
        ? { plan, value, ...(args.paidOn ? { paidOn: args.paidOn } : {}) }
        : { total, months, first, deposit: args.deposit ?? 0 };
    const body = { shop, client, request, ...details };
    try {
      await storage.setItemAsync(key, JSON.stringify({ endpoint, op, body }));
    } catch {
      throw Error(
        "Телефон не сохранил данные для проверки. Запрос не отправлен.",
      );
    }
    try {
      return await api(op, args);
    } catch (e) {
      if (!e.uncertain) await clear();
      throw e;
    }
  }
  async function resume(state, api) {
    if (state.u.id !== user) return null;
    const pending = await read();
    if (!pending) return null;
    const { op, body } = pending;
    const shop = state.shops.find((item) => item.id === body.shop);
    if (!shop || !["owner", "edit"].includes(shop.role)) {
      await clear();
      return null;
    }
    const payment = op === "pay";
    let result;
    try {
      result = await api(payment ? "checkPayment" : "checkPlan", body);
    } catch (e) {
      if (e.status !== 409) throw e;
      result = { recorded: false, conflict: true };
    }
    return {
      ...result,
      payment,
      shop: shop.id,
      client: body.client,
      value: payment ? body.value : body.total,
      plan: payment ? body.plan : result.id,
    };
  }
  return { send, resume, clear };
}

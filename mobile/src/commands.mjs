import { editStaff } from "./team.mjs";
import {
  archiveEntry,
  saveDraft,
  dropDraft,
  create,
  record,
  similarPayment,
  saveClient,
  saveItem,
} from "./store.mjs";
import { editShop, savePlan, templates } from "./shops.mjs";
import { conversation, finish } from "./workday.mjs";
import { closeDeal, moveReceipt, revise } from "./lifecycle.mjs";

// Both modes use the same domain operations. The API never accepts a replacement database.
export function applyCommand(db, { type, data: x }) {
  switch (type) {
    case "archive":
    case "restore":
      return archiveEntry(db, x, type === "restore");
    case "staff":
      return editStaff(db, x);
    case "client":
      return saveClient(db, x);
    case "item":
      return saveItem(db, x);
    case "draft":
      return saveDraft(db, x);
    case "dropDraft":
      return dropDraft(db, x.key);
    case "deal":
      return create(db, x);
    case "payment":
      if (!x.event.replaces && x.confirmed !== true) {
        const d = db.deals.find((d) => d.id === x.id),
          match = similarPayment(d, x.event);
        if (match && !d.events.some((e) => e.key === x.event.key))
          throw Error(
            "Похожий взнос уже есть. Подтвердите отдельное поступление в новой версии приложения.",
          );
      }
      return record(db, x.id, x.event);
    case "conversation":
      return conversation(db, x.id, x.input);
    case "finish":
      if (!db.deals.find((d) => d.id === x.id)?.task)
        throw Error("Задача не найдена.");
      return finish(db, x.id);
    case "revise":
      return revise(db, x.id, x.input);
    case "transfer":
      return moveReceipt(db, x.id, x.input);
    case "close":
      return closeDeal(db, x.id, x.input);
    case "shop":
      return editShop(db, x);
    case "plan":
      if (x.plan.id && !templates(db).some((p) => p.id === x.plan.id))
        throw Error("Шаблон не найден.");
      return savePlan(db, x.plan, x.main);
    case "primary":
      if (!templates(db).some((p) => p.id === x.id))
        throw Error("Шаблон не найден.");
      return { ...db, primary: x.id };
    default:
      throw Error("Неизвестная операция.");
  }
}
export function submitCommand(commit, type, data, success, onIssue) {
  const command = { type, data };
  if (commit.remote) return commit.remote(command, success, onIssue);
  success(commit((db) => applyCommand(db, command)));
}

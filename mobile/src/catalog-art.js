// Local 3D artwork from Microsoft Fluent Emoji. See assets/catalog/LICENSE.
const stems = new Map();
function register(source, words) {
  for (const word of words.split(" ")) stems.set(word, source);
}

register(
  require("../assets/catalog/hammer_and_wrench.png"),
  "монтаж установк ремонт демонтаж мастер сантех слесар настройк сборк обслужив сервис труб отделк кузовн автосервис",
);
register(
  require("../assets/catalog/scissors.png"),
  "стриж парикмах барбер ножниц",
);
register(
  require("../assets/catalog/broom.png"),
  "уборк клининг химчистк чистк веник пылесос",
);
register(
  require("../assets/catalog/nail_polish.png"),
  "маникюр педикюр ногт лак",
);
register(require("../assets/catalog/barber_pole.png"), "бород барбершоп салон");
register(
  require("../assets/catalog/lipstick.png"),
  "помад макияж визаж косметик косметолог",
);
register(
  require("../assets/catalog/hair_pick.png"),
  "расчес причес волос укладк",
);
register(require("../assets/catalog/razor.png"), "бритв брить триммер");
register(
  require("../assets/catalog/delivery_truck.png"),
  "достав перевоз переезд грузоперевоз грузов логистик курьер",
);
register(require("../assets/catalog/taxi.png"), "такси трансфер");
register(
  require("../assets/catalog/graduation_cap.png"),
  "обучен репетитор урок курс образован школ тренинг",
);
register(
  require("../assets/catalog/stethoscope.png"),
  "медицин врач лечени клиник осмотр кардиолог",
);
register(require("../assets/catalog/tooth.png"), "зуб стомат брекет");
register(require("../assets/catalog/syringe.png"), "инъек привив шприц");
register(
  require("../assets/catalog/pill.png"),
  "лекарств аптек витамин таблетк фарм",
);
register(require("../assets/catalog/glasses.png"), "очк оптик линз");
register(
  require("../assets/catalog/briefcase.png"),
  "консультаци бухгалтер бизнес офис докумен консалтинг",
);
register(
  require("../assets/catalog/balance_scale.png"),
  "адвокат нотариус юрид юрист",
);
register(
  require("../assets/catalog/artist_palette.png"),
  "дизайн худож рисован живопис арт",
);
register(
  require("../assets/catalog/paintbrush.png"),
  "покраск окраск маляр краск кист",
);
register(
  require("../assets/catalog/sewing_needle.png"),
  "пошив ателье шить швеи швея",
);
register(
  require("../assets/catalog/clapper_board.png"),
  "видеосъем монтажвидео видео",
);
register(
  require("../assets/catalog/camera.png"),
  "фотосъем фотоаппарат фотокамер фотограф фото камер видеонаблюд",
);
register(require("../assets/catalog/wrench.png"), "гаечн инструмент");
register(require("../assets/catalog/thermometer.png"), "термометр термостат");
register(
  require("../assets/catalog/snowflake.png"),
  "охлажден снежинк ледогенератор",
);
register(
  require("../assets/catalog/electric_plug.png"),
  "электрик проводк розетк кабел заряд адаптер шнур вилк электромонтаж электрич",
);
register(
  require("../assets/catalog/wireless.png"),
  "интернет роутер wi-fi wifi вайфай сетев модем вай-фай",
);
register(
  require("../assets/catalog/light_bulb.png"),
  "люстр освещен ламп светильник подсвет светодиод свет",
);
register(
  require("../assets/catalog/battery.png"),
  "аккумулятор powerbank пауэрбанк батарейк",
);
register(require("../assets/catalog/flashlight.png"), "фонар");
register(require("../assets/catalog/satellite_antenna.png"), "антенн спутник");
register(
  require("../assets/catalog/television.png"),
  "телевизор тв tv smarttv",
);
register(
  require("../assets/catalog/watch.png"),
  "часы часов smartwatch смарт-час applewatch браслетфитнес",
);
register(
  require("../assets/catalog/headphone.png"),
  "наушник гарнитур airpods эйрподс аудио",
);
register(require("../assets/catalog/microphone.png"), "микрофон вокал караоке");
register(
  require("../assets/catalog/speaker_high_volume.png"),
  "колонк акустик динамик саундбар реклам маркетинг",
);
register(require("../assets/catalog/radio.png"), "магнитол радио");
register(require("../assets/catalog/film_projector.png"), "проектор кинотеатр");
register(
  require("../assets/catalog/printer.png"),
  "принтер картридж сканер мфу",
);
register(require("../assets/catalog/computer_mouse.png"), "мышь мышк");
register(require("../assets/catalog/keyboard.png"), "клавиатур");
register(
  require("../assets/catalog/video_game.png"),
  "приставк playstation xbox геймпад консоль джойстик",
);
register(
  require("../assets/catalog/desktop_computer.png"),
  "компьютер пк системник процессор монитор моноблок imac видеокарт программ разработк сайт it",
);
register(
  require("../assets/catalog/laptop.png"),
  "ноутбук макбук macbook ультрабук лэптоп laptop",
);
register(
  require("../assets/catalog/mobile_phone.png"),
  "iphone айфон телефон смартфон samsung самсунг xiaomi redmi планшет ipad айпад honor huawei pixel электроник андроид galaxy хонор техно",
);
register(require("../assets/catalog/camera_with_flash.png"), "вспышк");
register(require("../assets/catalog/robot.png"), "робот автоматизац");
register(
  require("../assets/catalog/floppy_disk.png"),
  "накопител флешк ssd диск",
);
register(
  require("../assets/catalog/couch_and_lamp.png"),
  "диван софа мебель кушетк гарнитурмебел",
);
register(require("../assets/catalog/chair.png"), "кресл стул табурет пуф стол");
register(
  require("../assets/catalog/bed.png"),
  "кроват матрас спальн постель подушк одеял",
);
register(
  require("../assets/catalog/file_cabinet.png"),
  "шкаф комод стеллаж тумб гардероб",
);
register(require("../assets/catalog/mirror.png"), "зеркал");
register(require("../assets/catalog/door.png"), "двер");
register(require("../assets/catalog/window.png"), "окн стеклопакет балкон");
register(require("../assets/catalog/bathtub.png"), "ванн джакузи");
register(require("../assets/catalog/shower.png"), "душ смесител кран");
register(require("../assets/catalog/toilet.png"), "унитаз туалет");
register(require("../assets/catalog/soap.png"), "мыло мыл стирк");
register(
  require("../assets/catalog/sponge.png"),
  "губк моющ посудомоечн детейлинг",
);
register(require("../assets/catalog/bucket.png"), "ведр");
register(require("../assets/catalog/plunger.png"), "вантуз канализац");
register(require("../assets/catalog/toothbrush.png"), "щетк");
register(require("../assets/catalog/candle.png"), "свеч аромати");
register(
  require("../assets/catalog/potted_plant.png"),
  "растен кашпо горшок цветовод",
);
register(
  require("../assets/catalog/bouquet.png"),
  "букет цветы цветов флорист",
);
register(require("../assets/catalog/rose.png"), "роза розы");
register(require("../assets/catalog/tulip.png"), "тюльпан");
register(
  require("../assets/catalog/seedling.png"),
  "рассад семен сажен удобрен садов благоустройств",
);
register(require("../assets/catalog/framed_picture.png"), "картин декор рамк");
register(require("../assets/catalog/basket.png"), "корзин");
register(require("../assets/catalog/key.png"), "ключ замок");
register(
  require("../assets/catalog/house.png"),
  "дом недвижимост квартир коттедж аренд",
);
register(
  require("../assets/catalog/building_construction.png"),
  "строит бетон фундамент",
);
register(
  require("../assets/catalog/brick.png"),
  "кирпич плитк брусчатк камень",
);
register(
  require("../assets/catalog/wood.png"),
  "дерев пиломатериал доск брус ламинат паркет",
);
register(
  require("../assets/catalog/carpentry_saw.png"),
  "пилы пила бензопил лобзик",
);
register(require("../assets/catalog/axe.png"), "топор");
register(require("../assets/catalog/hammer.png"), "молоток перфоратор дрел");
register(require("../assets/catalog/screwdriver.png"), "отвертк шуруповерт");
register(require("../assets/catalog/ladder.png"), "лестниц стремянк");
register(
  require("../assets/catalog/nut_and_bolt.png"),
  "крепеж болт гайк саморез",
);
register(
  require("../assets/catalog/gear.png"),
  "запчаст деталь механизм шестерн автозапчаст станок станки оборудован",
);
register(
  require("../assets/catalog/toolbox.png"),
  "наборинструмент ящик техобслуж оборудование",
);
register(
  require("../assets/catalog/shield.png"),
  "охран безопасност сигнализац страхов",
);
register(require("../assets/catalog/fire_extinguisher.png"), "огнетуш пожарн");
register(require("../assets/catalog/wheel.png"), "шин дискколес колес покрыш");
register(require("../assets/catalog/fuel_pump.png"), "бензин топлив заправк");
register(require("../assets/catalog/oil_drum.png"), "автомасл смазк");
register(require("../assets/catalog/tractor.png"), "трактор сельхоз");
register(require("../assets/catalog/motorcycle.png"), "мотоцикл питбайк");
register(require("../assets/catalog/motor_scooter.png"), "скутер мопед");
register(
  require("../assets/catalog/kick_scooter.png"),
  "самокат электросамокат",
);
register(require("../assets/catalog/bicycle.png"), "велосипед велик вело");
register(
  require("../assets/catalog/automobile.png"),
  "авто машин транспорт bmw mercedes тойот лада ваз hyundai kia",
);
register(require("../assets/catalog/bus.png"), "автобус маршрут");
register(
  require("../assets/catalog/airplane.png"),
  "перелет авиабилет самолет авиаперевоз",
);
register(require("../assets/catalog/train.png"), "поезд железнодорож");
register(require("../assets/catalog/hotel.png"), "отел гостиниц");
register(
  require("../assets/catalog/beach_with_umbrella.png"),
  "отпуск туризм путевк туры отдых",
);
register(
  require("../assets/catalog/world_map.png"),
  "экскурси путешеств карта",
);
register(require("../assets/catalog/tent.png"), "палатк турпоход");
register(require("../assets/catalog/luggage.png"), "чемодан багаж");
register(require("../assets/catalog/backpack.png"), "рюкзак");
register(
  require("../assets/catalog/shopping_bags.png"),
  "шопинг бутик одежд аксессуар",
);
register(require("../assets/catalog/purse.png"), "сумк клатч кошелек");
register(require("../assets/catalog/dress.png"), "плать юбк сарафан");
register(require("../assets/catalog/jeans.png"), "джинс брюк штан");
register(require("../assets/catalog/shorts.png"), "шорты");
register(
  require("../assets/catalog/t-shirt.png"),
  "футболк майк свитер толстовк худи свитшот",
);
register(
  require("../assets/catalog/coat.png"),
  "пальто куртк пуховик плащ шуб дубленк",
);
register(require("../assets/catalog/necktie.png"), "рубаш галстук костюм");
register(require("../assets/catalog/scarf.png"), "шарф платок");
register(
  require("../assets/catalog/billed_cap.png"),
  "кепк бейсболк шапк панам",
);
register(require("../assets/catalog/gloves.png"), "перчатк варежк");
register(require("../assets/catalog/socks.png"), "носки носок");
register(
  require("../assets/catalog/running_shoe.png"),
  "кроссов кеды обувь кедов кросс nike adidas",
);
register(
  require("../assets/catalog/high-heeled_shoe.png"),
  "туфл каблук босоножк",
);
register(require("../assets/catalog/hiking_boot.png"), "ботинк сапог");
register(require("../assets/catalog/sunglasses.png"), "солнцезащитн");
register(require("../assets/catalog/umbrella.png"), "зонт");
register(require("../assets/catalog/ring.png"), "кольц перстен ювелир");
register(
  require("../assets/catalog/gem_stone.png"),
  "бриллиант серьг украшен ожерель бус серебр золот бижутер кулон",
);
register(require("../assets/catalog/ribbon.png"), "лент бант");
register(require("../assets/catalog/yarn.png"), "пряж вязани вязан");
register(require("../assets/catalog/teddy_bear.png"), "игруш мягкиемиш кукл");
register(
  require("../assets/catalog/puzzle_piece.png"),
  "пазл конструктор лего lego",
);
register(
  require("../assets/catalog/baby_bottle.png"),
  "детскоепитан бутылочк младен малыш новорожд коляск",
);
register(
  require("../assets/catalog/balloon.png"),
  "шарик воздушныешар праздник гелиев",
);
register(
  require("../assets/catalog/wrapped_gift.png"),
  "подарок подароч подарки сувенир упаковк",
);
register(
  require("../assets/catalog/party_popper.png"),
  "вечерин мероприят анимац торжеств",
);
register(
  require("../assets/catalog/wedding.png"),
  "свадьб свадеб бракосочетан",
);
register(require("../assets/catalog/guitar.png"), "гитар гитарн");
register(
  require("../assets/catalog/musical_keyboard.png"),
  "пианино синтезатор фортепиан",
);
register(require("../assets/catalog/musical_notes.png"), "музык");
register(require("../assets/catalog/drum.png"), "барабан");
register(require("../assets/catalog/violin.png"), "скрипк");
register(
  require("../assets/catalog/books.png"),
  "книг учебник литератур библиотек",
);
register(
  require("../assets/catalog/notebook.png"),
  "блокнот тетрад ежедневник",
);
register(require("../assets/catalog/pen.png"), "ручк канцтовар");
register(require("../assets/catalog/pencil.png"), "карандаш");
register(require("../assets/catalog/open_book.png"), "печат полиграф");
register(require("../assets/catalog/newspaper.png"), "газета журнал");
register(require("../assets/catalog/calendar.png"), "календар планирован");
register(require("../assets/catalog/ticket.png"), "билет концерт");
register(require("../assets/catalog/trophy.png"), "кубок наград медал");
register(require("../assets/catalog/soccer_ball.png"), "футбол мяч спорт");
register(require("../assets/catalog/basketball.png"), "баскетбол");
register(require("../assets/catalog/tennis.png"), "теннис ракетк");
register(require("../assets/catalog/volleyball.png"), "волейбол");
register(require("../assets/catalog/boxing_glove.png"), "бокс единоборств");
register(
  require("../assets/catalog/running_shirt.png"),
  "фитнес тренажер трениров",
);
register(require("../assets/catalog/skis.png"), "лыж");
register(require("../assets/catalog/ice_skate.png"), "коньки коньков");
register(
  require("../assets/catalog/fishing_pole.png"),
  "рыбал снаст удочк спиннинг",
);
register(require("../assets/catalog/dog.png"), "собак щенок щенк");
register(require("../assets/catalog/cat.png"), "кот кошк котен котят");
register(
  require("../assets/catalog/paw_prints.png"),
  "зоо груминг ветери питом животн",
);
register(
  require("../assets/catalog/hamburger.png"),
  "бургер гамбургер чизбургер",
);
register(require("../assets/catalog/pizza.png"), "пицц");
register(require("../assets/catalog/sushi.png"), "суши ролл");
register(require("../assets/catalog/hot_dog.png"), "хотдог хот-дог");
register(require("../assets/catalog/sandwich.png"), "сэндвич бутерброд");
register(require("../assets/catalog/french_fries.png"), "фри картофри");
register(require("../assets/catalog/burrito.png"), "шаурм шаверм буррито");
register(require("../assets/catalog/taco.png"), "тако");
register(
  require("../assets/catalog/dumpling.png"),
  "пельмен вареник хинкал мант",
);
register(require("../assets/catalog/spaghetti.png"), "макарон спагетт паста");
register(
  require("../assets/catalog/steaming_bowl.png"),
  "рамен лапш суп лагман бульон",
);
register(require("../assets/catalog/cooked_rice.png"), "рис плов");
register(
  require("../assets/catalog/pot_of_food.png"),
  "блюд обед ужин еда питани кейтеринг кухня ресторан кафе плита плиты",
);
register(require("../assets/catalog/green_salad.png"), "салат зелень овощ");
register(
  require("../assets/catalog/cut_of_meat.png"),
  "мясо стейк говядин баранин фарш шашлык",
);
register(
  require("../assets/catalog/poultry_leg.png"),
  "куриц курин крылышк индейк",
);
register(require("../assets/catalog/fish.png"), "рыб лосос семг форел");
register(require("../assets/catalog/shrimp.png"), "кревет морепродукт");
register(require("../assets/catalog/egg.png"), "яйц");
register(require("../assets/catalog/cheese_wedge.png"), "сыр");
register(require("../assets/catalog/bread.png"), "хлеб батон выпечк пекар");
register(require("../assets/catalog/croissant.png"), "круассан булочк");
register(require("../assets/catalog/pancakes.png"), "блин олад");
register(require("../assets/catalog/birthday_cake.png"), "торт");
register(require("../assets/catalog/cupcake.png"), "капкейк маффин кекс");
register(
  require("../assets/catalog/shortcake.png"),
  "пирож десерт кондитер сладост",
);
register(require("../assets/catalog/cookie.png"), "печень бисквит");
register(require("../assets/catalog/chocolate_bar.png"), "шоколад");
register(require("../assets/catalog/candy.png"), "конфет карамел");
register(require("../assets/catalog/ice_cream.png"), "морожен пломбир");
register(require("../assets/catalog/honey_pot.png"), "медовый медок");
register(
  require("../assets/catalog/hot_beverage.png"),
  "кофе капучино эспрессо американо латте какао кофемаш кофеварк",
);
register(require("../assets/catalog/teapot.png"), "чай чайник завар");
register(
  require("../assets/catalog/glass_of_milk.png"),
  "молок молочн кефир йогурт",
);
register(
  require("../assets/catalog/cup_with_straw.png"),
  "сок лимонад смузи напит коктейл",
);
register(require("../assets/catalog/bubble_tea.png"), "бабл");
register(
  require("../assets/catalog/droplet.png"),
  "вода питьев фильтр воды водоочист",
);
register(require("../assets/catalog/strawberry.png"), "клубник ягод");
register(require("../assets/catalog/banana.png"), "банан");
register(require("../assets/catalog/red_apple.png"), "яблок фрукт");
register(require("../assets/catalog/grapes.png"), "виноград");
register(require("../assets/catalog/watermelon.png"), "арбуз");
register(require("../assets/catalog/lemon.png"), "лимон");
register(require("../assets/catalog/pineapple.png"), "ананас");
register(require("../assets/catalog/avocado.png"), "авокадо");
register(require("../assets/catalog/tomato.png"), "помидор томат");
register(require("../assets/catalog/carrot.png"), "морков");
register(require("../assets/catalog/potato.png"), "картофел картош");
register(require("../assets/catalog/package.png"), "посылк коробк");

register(
  require("../assets/appliances/radiator.png"),
  "радиатор отоплен обогрев батаре отопител",
);
register(require("../assets/appliances/ac.png"), "кондиционер сплит");
register(
  require("../assets/appliances/boiler.png"),
  "котел котл водонагревател бойлер",
);
register(
  require("../assets/appliances/washer.png"),
  "стиральн стиралк сушильн",
);
register(require("../assets/appliances/fridge.png"), "холодил морозил");

function match(text) {
  const words =
    String(text ?? "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .match(/[а-яa-z0-9-]+/g) ?? [];
  if (words[0]?.startsWith("установк") && words[1]?.startsWith("котл"))
    return stems.get("гаечн");
  if (words[0]?.startsWith("монтаж") && words[1]?.startsWith("кондиционер"))
    return stems.get("кондиционер");
  for (const word of words) {
    for (let n = Math.min(word.length, 24); n >= 2; n--) {
      const source = stems.get(word.slice(0, n));
      if (source) return source;
    }
  }
}

export function catalogArt(item) {
  return (
    match(item.name) ??
    match(item.market?.category) ??
    match(item.market?.model) ??
    (item.service ? stems.get("ремонт") : stems.get("коробк"))
  );
}

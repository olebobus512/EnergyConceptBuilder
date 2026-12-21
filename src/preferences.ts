import { reactive, watch, watchEffect } from "vue";
export const palettes: Record<string, string[]> = {
  Concept: ["#101010", "#181818", "#252525", "#292929", "#eeeeee", "#f2cd65"],
  Light: ["#e6e7e9", "#fafafa", "#ffffff", "#e4e5e8", "#202128", "#ffcd59"],
  Ocean: ["#07151c", "#102832", "#193641", "#244452", "#e7f7ff", "#67d6d0"],
  AMOLED: ["#000000", "#050505", "#121212", "#191919", "#ffffff", "#f2cd65"],
};
const defaults = {
  language: "English",
  theme: "Concept",
  custom: [...palettes.Concept],
  glass: true,
  blur: 26,
  opacity: 68,
  font: 14,
  scale: 100,
  compact: false,
  motion: true,
  spot: false,
  left: 250,
  right: 298,
  bottom: 190,
  tree: true,
  inspector: true,
  browser: true,
  auto: 30,
  grid: 20,
  snap: true,
  author: "",
  image: "",
  thumb: 84,
  engine: "Engine Independent",
  limit: 50,
};
export const prefs: typeof defaults = reactive({
  ...defaults,
  ...JSON.parse(localStorage.getItem("ecb1") || "{}"),
});
watch(prefs, () => localStorage.setItem("ecb1", JSON.stringify(prefs)));
export const languages = [
  "English",
  "Русский",
  "日本語",
  "中文",
  "Español",
  "עברית",
];
const words: Record<string, string> = {
  "Discard changes": "Отменить несохранённые изменения",
  "New project": "Новый проект|新規作成|新建项目|Nuevo proyecto|פרויקט חדש",
  "Open project": "Открыть проект|開く|打开项目|Abrir proyecto|פתיחת פרויקט",
  "Recent projects":
    "Недавние проекты|最近のプロジェクト|最近的项目|Proyectos recientes|פרויקטים אחרונים",
  Import: "Импорт|読み込み|导入|Importar|ייבוא",
  Settings: "Настройки|設定|设置|Ajustes|הגדרות",
  Search: "Поиск|検索|搜索|Buscar|חיפוש",
  Create: "Создать|作成|创建|Crear|יצירה",
  Cancel: "Отмена|キャンセル|取消|Cancelar|ביטול",
  Name: "Название|名前|名称|Nombre|שם",
  Location: "Папка|場所|位置|Ubicación|מיקום",
  Description: "Описание|説明|描述|Descripción|תיאור",
  Engine: "Движок|エンジン|引擎|Motor|מנוע",
  Version: "Версия|バージョン|版本|Versión|גרסה",
  Template: "Шаблон|テンプレート|模板|Plantilla|תבנית",
  Objects: "Объекты|オブジェクト|对象|Objetos|אובייקטים",
  Inspector: "Инспектор|詳細|检查器|Inspector|מאפיינים",
  Content: "Ресурсы|コンテンツ|内容|Contenido|תוכן",
  Problems: "Проблемы|問題|问题|Problemas|בעיות",
  Output: "Вывод|出力|输出|Salida|פלט",
  Verification: "Верификация|検証|验证|Verificación|אימות",
  Save: "Сохранить|保存|保存|Guardar|שמירה",
  General: "Общие|一般|通用|General|כללי",
  Appearance: "Оформление|外観|外观|Apariencia|מראה",
  Language: "Язык|言語|语言|Idioma|שפה",
  Properties: "Свойства|プロパティ|属性|Propiedades|תכונות",
  Variables: "Переменные|変数|变量|Variables|משתנים",
  File: "Файл|ファイル|文件|Archivo|קובץ",
  Edit: "Правка|編集|编辑|Editar|עריכה",
  View: "Вид|表示|视图|Vista|תצוגה",
  Project: "Проект|プロジェクト|项目|Proyecto|פרויקט",
  Object: "Объект|オブジェクト|对象|Objeto|אובייקט",
  Category: "Категория|カテゴリ|类别|Categoría|קטגוריה",
  Map: "Карта|マップ|地图|Mapa|מפה",
  Help: "Справка|ヘルプ|帮助|Ayuda|עזרה",
  History: "История|履歴|历史|Historial|היסטוריה",
  Delete: "Удалить|削除|删除|Eliminar|מחיקה",
  Export: "Экспорт|書き出し|导出|Exportar|ייצוא",
  "No recent projects": "Нет недавних проектов",
  "Choose folder": "Выбрать папку",
  "Game name": "Название игры",
  Genre: "Жанр",
  Platforms: "Платформы",
  Mode: "Режим",
  Units: "Единицы",
  Type: "Тип",
  Tools: "Инструменты",
  Team: "Команда",
  Window: "Окно",
  Undo: "Отменить",
  Redo: "Повторить",
  Validate: "Проверить",
  Relationships: "Связи",
  Events: "События",
  States: "Состояния",
  Tests: "Тесты",
  Comments: "Комментарии",
  Assets: "Ресурсы",
  Logic: "Логика",
  Graph: "Граф",
  Document: "Документ",
  Owner: "Ответственный",
  Status: "Статус",
  Duplicate: "Дублировать",
  Rename: "Переименовать",
  Copy: "Копировать",
  Paste: "Вставить",
  About: "О программе",
  Workspace: "Рабочая область",
  Editors: "Редакторы",
  Projects: "Проекты",
  Shortcuts: "Сочетания клавиш",
  Performance: "Производительность",
  Collaboration: "Совместная работа",
  Extensions: "Расширения",
  Close: "Закрыть",
  Saved: "Сохранено",
  Unsaved: "Есть изменения",
  Backlinks: "Обратные ссылки",
  Preview: "Предпросмотр",
  Add: "Добавить",
  All: "Все",
  Restore: "Восстановить",
};
export const t = (s: string) =>
  words[s]?.split("|")[languages.indexOf(prefs.language) - 1] || s;
watchEffect(() => {
  const root = document.documentElement;
  root.dir = prefs.language === "עברית" ? "rtl" : "ltr";
  const colors = palettes[prefs.theme] || prefs.custom;
  ["bg", "panel", "bar", "button", "text", "accent"].forEach((k, i) =>
    root.style.setProperty("--" + k, colors[i]),
  );
  root.style.setProperty(
    "--opacity",
    (prefs.glass ? prefs.opacity : 100) + "%",
  );
  root.style.setProperty("--blur", (prefs.glass ? prefs.blur : 0) + "px");
  root.style.fontSize = prefs.font + "px";
  root.style.zoom = String(prefs.scale / 100);
  root.classList.toggle("compact", prefs.compact);
  root.classList.toggle("static", !prefs.motion);
  root.classList.toggle("spot", prefs.spot);
});

# Energy Concept Builder 0.1.0

**Design the game before you build it.**  
Energy Project by Suharik Studios

Windows x64 · Tauri 2 · Vue 3 · Rust. Первая рабочая версия для локального проектирования игры. Для запуска нужен Microsoft Edge WebView2 Runtime.

## Быстрый старт

1. Откройте Energy Concept Builder.exe. Кнопка Open project открывает файл .ecb. Для поставляемого примера выберите Concept Demo/Concept Demo.ecb. Можно создать свой экземпляр через Concept Demo и Choose folder.
2. Выберите Shop в дереве. В описании введите @ и выберите объект. Ссылки в предпросмотре открывают цели. Имена можно менять в Inspector. Добавьте параметры через Properties или Variables. Для векторов используйте значения вида [2, 3].
3. Откройте Market square. Перетащите объект из дерева на поле или выберите его в списке и нажмите Add. Перетаскивание пустого поля сдвигает вид. Колесо меняет масштаб. Выберите экземпляр для настройки размера, угла и слоя.
4. Через Import на вкладке Content скопируйте ресурс в проект. Привяжите его в Inspector → Assets. Откройте Shop screen, чтобы посмотреть макет интерфейса.
5. В Balance нажмите Simulate. В Output появится переход от 50 к 40. Перейдите в Rattle для просмотра контракта и отдельного запуска проверки. Подробности в [архитектуре](ARCHITECTURE.md).
6. Нажмите Validate. Выберите запись в Problems для перехода к объекту. В Graph перетаскивайте узлы, наведите на ребро для просмотра типа, дважды щёлкните узел для перехода.
7. Ctrl+S сохраняет. File → Project Manager возвращает к списку проектов. История доступна в Inspector → History. Restore загружает снимок всего проекта в редактор. Отмена доступна через Ctrl+Z.
8. AI открывает локальный экспорт. Выберите Project для всего проекта. Package содержит данные и ресурсы. Внешние сервисы автоматически ничего не получают.

## Сборка

Нужны Node.js 24, npm, стабильный Rust с MSVC, Windows SDK, Visual Studio C++ Build Tools и WebView2. Команды выполняются в корне репозитория.

```powershell
npm ci
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri build -- --no-bundle
```

Для тестов Playwright нужен Edge. Для разработки запустите `npm run tauri dev`. Исполняемый файл собирается в src-tauri/target/release/energy-concept-builder.exe. Генерация дополнительного примера в соседней папке релиз выполняется отдельной командой `cargo test --manifest-path src-tauri/Cargo.toml release_demo -- --ignored`. Папка релиз должна существовать, а путь проекта должен быть свободен.

## Локальный MCP

```powershell
& '.\Energy Concept Builder.exe' --mcp 'D:\Games\Game\Game.ecb'
```

Запускайте как stdio-сервер из MCP-клиента, передавая абсолютный путь к исполняемому файлу и аргументы отдельными строками. Сервер читает сохранённый проект при каждом запросе. Он не изменяет файлы. Инструменты перечислены в [mcp.rs](src-tauri/src/mcp.rs). Для обычного запуска с проектом вместо --mcp укажите --open.

[Формат проекта](PROJECT_FORMAT.md) · [Архитектура](ARCHITECTURE.md) · [Границы версии](ROADMAP.md)

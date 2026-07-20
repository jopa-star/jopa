# Helium Agent

Единый установщик для **[Helium](https://github.com/imputnet/helium)** и **[Browser Harness](https://github.com/browser-use/browser-harness)**. Helium остаётся настоящим приватным браузером (мы не форкаем и не вендорим гигантский Chromium), а Harness подключается к его CDP-интерфейсу для управления агентом, записи и self-healing automation.

## Быстрая установка

```bash
git clone <URL-ЭТОГО-РЕПОЗИТОРИЯ>
cd jopa
./install.sh
.venv/bin/helium-agent doctor
```

Установщик создаёт изолированное окружение, ставит актуальный `browser-harness` и пытается скачать совместимый официальный asset последнего релиза Helium. Архив Helium сохраняется в `~/.local/share/helium-agent`; способ установки архива зависит от ОС (на macOS используйте DMG, на Linux — пакет/архив из Releases). Это сделано намеренно: проект не подменяет подпись бинарника и не распространяет чужой Chromium внутри репозитория.

## Запуск агента

Запустите Helium с CDP (порт доступен только локально):

```bash
helium --remote-debugging-port=9222 --user-data-dir="$HOME/.local/share/helium-agent/profile"
.venv/bin/helium-agent harness
```

`helium-agent harness` выставляет `BU_CDP_URL=http://127.0.0.1:9222` и передаёт управление upstream Browser Harness. Не открывайте CDP наружу: любой процесс, имеющий доступ к порту, сможет управлять браузером.

## Команды

* `helium-agent install` — обновить интеграцию;
* `helium-agent doctor` — проверить Python, конфигурацию, Harness и релиз;
* `helium-agent harness` — подключить агент к уже запущенному Helium.

Поддерживаются Python 3.11+ и ОС, для которых публикуются релизы Helium. Для облачных браузеров Harness продолжает поддерживать собственный `BROWSER_USE_API_KEY`.

## Архитектура и лицензии

Это тонкий integration layer, а не попытка склеить две несовместимые кодовые базы Chromium и Python. Версии и исходники берутся напрямую у авторов во время установки; лицензии остаются лицензиями соответствующих проектов (Helium — GPLv3, Browser Harness — MIT). Перед коммерческим распространением проверьте обязательства GPL и лицензии зависимостей.

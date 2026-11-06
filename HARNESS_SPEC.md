# SYSTEM SPEC FOR DEEPSEEK 4.1 FLASH (VIBEWAVE ARCHITECT)

## ЖЕСТКИЕ ПРАВИЛА ГЕНЕРАЦИИ КОДА
1. ЗАПРЕЩЕНО использовать `// TODO`, `// ... остальной код`, пропуски импортов или заглушки. Каждый файл пишется ЦЕЛИКОМ от первой до последней строчки.
2. Стек: Next.js 14+ (App Router, `src/`), TypeScript, Tailwind CSS, Framer Motion, Lucide React, NextAuth.
3. ИИ-движок: DeepSeek 4.1 Flash через пакет `openai` (`baseURL: "https://api.deepseek.com"`, модель из `process.env.DEEPSEEK_MODEL || "deepseek-chat"`, всегда `response_format: { type: "json_object" }`).
4. Эстетика: Техно-минимализм, цвет фона `#050505`, шрифты `Space Grotesk` и `JetBrains Mono`, акценты неоновый зеленый (`#22c55e`) и циан (`#06b6d4`), панели `bg-white/[0.03] backdrop-blur-xl border border-white/10`.

## АРХИТЕКТУРА VIBEWAVE
- **ДНК Аккаунта:** Сбор Top Tracks (`short_term`, `medium_term`, `long_term`), Recently Played, Saved Tracks и Top Artists/Genres.
- **Context Seeding Engine:** Учет дня недели, времени суток, погоды за окном (Open-Meteo API) и праздников (Новый год, Рождество и т.д.). Автоматически выставляет стартовые ползунки.
- **Гибридный ввод:** Текстовый промпт + тумблер `Context Mode` + 4 ползунка (`energy`, `mood`, `tempo`, `bass` от 0.0 до 1.0).
- **Кривая волны (Wave Curve):** DeepSeek переводит вайб в целевые аудио-параметры (`energy`, `valence`, `tempo`, `danceability`, `acousticness`, `instrumentalness`) и строит живой буфер на 5 треков с плавным переходом параметров (flow).
- **Открытая очередь и Скип-Реакция:** Очередь из 5 треков открыта. Удаление трека крестиком или ранний скип (<30 сек) шлет сигнал в DeepSeek для мгновенного пересчета хвоста очереди.
- **CLI-Терминал Плейлистов:** Доступ к личным плейлистам Spotify в стиле олдскульного UNIX-терминала (`ls -la`, `drwxr-xr-x`, навигация по папкам).
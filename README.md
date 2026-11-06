# VibeWave

Техно-минималистичный музыкальный плеер на базе Spotify Premium с ИИ-диджей (DeepSeek 4.1 Flash).

## Стек технологий
- **Next.js 14+** (App Router, TypeScript)
- **Tailwind CSS** + **Framer Motion** + **Lucide React**
- **Spotify Web Playback SDK** для воспроизведения
- **DeepSeek API** для ИИ-диджея
- **NextAuth.js** для аутентификации через Spotify

## Особенности
- Глубокий профилировщик аккаунта: Top Tracks, Recently Played, Saved Tracks
- Context Seeding Engine: день недели, время, погода, праздники
- Гибридный контроллер волны: текстовый ввод + 4 ползунка (Energy, Mood, Tempo, Bass)
- Живой буфер: открытая очередь из 5 треков
- Old-School CLI Playlist Explorer

## Начало работы

### Установка
```bash
npm install
```

### Конфигурация
Создайте `.env.local` с переменными окружения:
```
SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
NEXTAUTH_SECRET=your_nextauth_secret
NEXTAUTH_URL=http://localhost:3000
DEEPSEEK_API_KEY=your_deepseek_api_key
```

### Запуск
```bash
npm run dev
```

Приложение будет доступно по адресу http://localhost:3000
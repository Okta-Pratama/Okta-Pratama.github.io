/*
 * Project list — edit this file to add, remove, or update projects.
 *
 * Fields:
 *   title        Project name
 *   subtitle     Short tagline shown above the description (optional)
 *   description  1–2 sentences about the project
 *   status       Small label next to the name, e.g. "In development". Leave out when released.
 *   category     Array of filter tags: "web", "app", "games", "learn"
 *                (a filter tab is hidden automatically when no project uses it)
 *   tech         Array of technologies
 *   image        Optional fallback image. Cards automatically use a screenshot of
 *                liveUrl (see autoScreenshot in config.js); this image is used when
 *                there is no liveUrl or the screenshot fails.
 *   tint         Background colour of the card (dark mode darkens it automatically)
 *   screens      Optional product screens, shown in device frames instead of "image"
 *                and the automatic screenshot. Hovering the card shows all of them.
 *                device = "phone" or "tablet" (default)
 *                show   = place while hovered: [x, y, width] in % of the card's width
 *                rest   = place before that: [x, y, width, degrees]; left out = hidden
 *   liveUrl      Live demo URL. Leave "" (or "TODO") to hide the "Live Demo" button.
 *   repoUrl      Source code URL. Leave "" (or "TODO") to hide the "Source Code" button.
 */
const projectsData = [
  {
    "title": "Fastune Studio",
    "subtitle": "Desktop Digital Audio Workstation",
    "description": "A desktop app for making music: record and edit audio, write MIDI with built-in instruments, add effects, mix, and export to WAV or MP3.",
    "status": "In development",
    "category": ["app"],
    "image": "",
    "tech": ["Tauri", "React", "TypeScript", "Rust"],
    "tint": "#c5ccdb",
    "screens": [
      { "src": "screens/fastune-editor.webp", "alt": "Fastune Studio editor with timeline, mixer, and effects", "show": [20, 3, 60], "rest": [7, 15, 98, -6] },
      { "src": "screens/fastune-mixer.webp", "alt": "Fastune Studio mixer", "show": [5, 43, 44] },
      { "src": "screens/fastune-mastering.webp", "alt": "Fastune Studio mastering view", "show": [51, 43, 44] }
    ],
    "liveUrl": "https://fastune.my.id",
    "repoUrl": ""
  },
  {
    "title": "Lazy Breaker",
    "subtitle": "Beat Procrastination, Earn Your Free Time",
    "description": "A productivity app for Android, Windows, and web that combines schedules, task boards, focus timers, and reading. The more productive you are, the more leisure time you earn.",
    "status": "In development",
    "category": ["app", "web"],
    "image": "",
    "tech": ["React", "TypeScript", "Tauri", "Capacitor", "Supabase"],
    "tint": "#e6e6d9",
    "screens": [
      { "src": "screens/lazybreaker-today.webp", "alt": "Lazy Breaker today page on desktop", "show": [5, 4, 54], "rest": [6, 14, 80, -6] },
      { "src": "screens/lazybreaker-board.webp", "alt": "Lazy Breaker task board on desktop", "show": [15, 29, 54] },
      { "src": "screens/lazybreaker-phone.webp", "alt": "Lazy Breaker today page on a phone", "device": "phone", "show": [70, 5, 25], "rest": [67, 8, 32, 8] }
    ],
    "liveUrl": "https://lazybreaker.my.id",
    "repoUrl": ""
  },
  {
    "title": "Command Protocol",
    "subtitle": "2D Game with Command Protocol Mechanics",
    "description": "Coming soon.",
    "status": "In development",
    "category": ["games"],
    "image": "",
    "tech": ["Godot"],
    "tint": "#cbc9d3",
    "liveUrl": "",
    "repoUrl": ""
  },
  {
    "title": "101",
    "subtitle": "101 Mini Games in One Place",
    "description": "Coming soon.",
    "status": "In development",
    "category": ["web", "games"],
    "image": "",
    "tech": ["HTML", "JavaScript", "Supabase", "PostgreSQL", "CSS"],
    "tint": "#cfdacb",
    "liveUrl": "",
    "repoUrl": ""
  }
];

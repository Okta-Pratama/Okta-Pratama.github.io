/*
 * Project list — edit this file to add, remove, or update projects.
 *
 * Fields:
 *   title        Project name
 *   subtitle     Short tagline shown above the description (optional)
 *   description  1–2 sentences about the project
 *   category     Array of filter tags: "web", "app", "games", "project", "learn"
 *                (a filter tab is hidden automatically when no project uses it)
 *   tech         Array of technologies
 *   image        Optional fallback image. Cards automatically use a screenshot of
 *                liveUrl (see autoScreenshot in config.js); this image is used when
 *                there is no liveUrl or the screenshot fails.
 *   liveUrl      Live demo URL. Leave "" (or "TODO") to hide the "Live Demo" button.
 *   repoUrl      Source code URL. Leave "" (or "TODO") to hide the "Source Code" button.
 */
const projectsData = [
  {
    "title": "Fastune Studio",
    "subtitle": "Desktop Digital Audio Workstation",
    "description": "A desktop app for making music: record and edit audio, write MIDI with built-in instruments, add effects, mix, and export to WAV or MP3.",
    "category": ["app", "project"],
    "image": "",
    "tech": ["Tauri", "React", "TypeScript", "Rust"],
    "liveUrl": "https://fastune.my.id",
    "repoUrl": ""
  },
  {
    "title": "Lazy Breaker",
    "subtitle": "Beat Procrastination, Earn Your Free Time",
    "description": "A productivity app for Android, Windows, and web that combines schedules, task boards, focus timers, and reading. The more productive you are, the more leisure time you earn.",
    "category": ["app", "web", "project"],
    "image": "",
    "tech": ["React", "TypeScript", "Tauri", "Capacitor", "Supabase"],
    "liveUrl": "https://lazy-breaker.vercel.app",
    "repoUrl": ""
  },
  {
    "title": "Command Protocol",
    "subtitle": "2D Game with Command Protocol Mechanics",
    "description": "Coming soon.",
    "category": ["games", "project"],
    "image": "",
    "tech": ["Godot"],
    "liveUrl": "",
    "repoUrl": ""
  },
  {
    "title": "101",
    "subtitle": "101 Mini Games in One Place",
    "description": "Coming soon.",
    "category": ["web", "games", "project"],
    "image": "",
    "tech": ["HTML", "JavaScript", "Supabase", "PostgreSQL", "CSS"],
    "liveUrl": "",
    "repoUrl": ""
  }
];

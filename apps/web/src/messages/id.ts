/** Interface text for Phase 1. Kept apart from components (ADR-0006). */
export const id = {
  meta: {
    title: "Stoa Academy",
    description: "Belajar Bahasa Inggris dari dasar menuju IELTS Academic, selangkah demi selangkah.",
  },
  home: {
    status: "Sedang dibangun",
    heading: "Mulai dari harimu sendiri.",
    intro:
      "Stoa Academy membantu kamu belajar Bahasa Inggris dari dasar menuju IELTS Academic. Unit pertama dimulai dari hal yang kamu lakukan setiap hari.",
    unitLabel: "Fase 1, unit 1",
    unitTitle: "My day, my routine",
    unitSummary: "Lima sesi pendek, masing-masing sekitar 20 menit.",
    disclaimer:
      "Stoa Academy adalah alat belajar mandiri. Kami tidak menjamin skor IELTS, dan hasil latihan di sini bukan skor resmi.",
  },
  sessions: [
    { title: "My day, my routine", focus: "Kosakata kegiatan harian" },
    { title: "Read a simple notice", focus: "Membaca pengumuman pendek" },
    { title: "Listen for time and place", focus: "Menyimak waktu dan tempat" },
    { title: "Talk about your weekday", focus: "Grammar dan berbicara" },
    { title: "Write about your day", focus: "Menulis paragraf pendek" },
  ],
} as const;

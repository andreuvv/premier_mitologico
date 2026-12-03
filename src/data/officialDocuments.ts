// Documentos oficiales de cada formato (reglas, preguntas frecuentes, oráculos).

export type OfficialDocument = { name: string; link: string };

export type OfficialDocumentSection = {
  title: string;
  family: 'pb' | 'fx';
  subtitle: OfficialDocument[];
  faqDocuments: OfficialDocument[];
  documents: OfficialDocument[];
};

export const OFFICIAL_DOCUMENTS: OfficialDocumentSection[] = [
  {
    title: 'Primer Bloque',
    family: 'pb',
    subtitle: [
      { name: 'Racial Edición', link: 'https://mitoxicos.cl/game-formats/primerBloque/primerBloqueRacialEdicion' },
      { name: 'Racial Libre', link: 'https://mitoxicos.cl/game-formats/primerBloque/primerBloqueRacialLibre' },
    ],
    faqDocuments: [
      {
          name: 'F.A.Q. - Mayo 2026',
          link: 'https://drive.google.com/file/d/1GDDiu7p0vxFzmi9u3V_Yil2X_VJSesla/view',
      },
      {
          name: 'F.A.Q. - Abril 2024',
          link: 'https://drive.google.com/file/d/1l6W5Qnc_Xp93i52tOflLaz1E-wzF3NM2/view',
      },
      {
          name: 'F.A.Q. - Septiembre 2023',
          link: 'https://blog.myl.cl/wp-content/uploads/2023/09/Documento-de-Preguntas-Frecuentes-MyL-Primer-Bloque-Septiembre-2023.pdf',
      },
      {
          name: 'F.A.Q. - Mayo 2023',
          link: 'https://blog.myl.cl/wp-content/uploads/2023/05/Documento-de-Preguntas-Frecuentes-MyL-Primer-Bloque-Mayo-2023_ligero.pdf',
      }
    ],
    documents: [
      {
          name: 'Documento Actualizado de Reglas (D.A.R) - Julio 2021',
          link: 'https://drive.google.com/file/d/1vRDfyMMHdfy_qQrLX4zfAE83XYcH-IBH/view',
      },
      {
          name: 'Oráculo Ra Aniversario',
          link: 'https://drive.google.com/file/d/1RnaG_evDVGQ3VWAOX25xUkKWt1EhLC0z/view',
      },
      {
          name: 'Oráculo Colmillos de Avalon e Inframundo',
          link: 'https://blog.myl.cl/wp-content/uploads/2025/10/Oraculo-Colmillos-v1.0_compressed.pdf',
      },
      {
          name: 'Oráculo LootBox 2025',
          link: 'https://blog.myl.cl/wp-content/uploads/2026/02/Oraculo-Lootbox-PB-2025.pdf',
      },
      {
          name: 'Oráculo Toolkit PB 2026',
          link: 'https://blog.myl.cl/wp-content/uploads/2026/03/Oraculo-Toolkit-PB-2026.pdf',
      },
      {
          name: 'Oráculo Leyendas PB 4.0',
          link: 'https://drive.google.com/file/d/1j5aSLSNcw0qlXTmo8Uo8sAeF3w7k-J7x/view',
      },
    ],
  },
  {
    title: 'Furia Extendido',
    family: 'fx',
    subtitle: [
      { name: 'Racial Libre', link: 'https://mitoxicos.cl/game-formats/bloqueFuria/bloqueFuriaRacialLibre' },
      { name: 'Racial Ragnarok', link: 'https://mitoxicos.cl/game-formats/formatosEspeciales/ragnarok' },
    ],
    faqDocuments: [
      {
          name: 'F.A.Q. - Agosto 2025',
          link: 'https://drive.google.com/file/d/1lalgtNHq-0QftFw26gLmV7Lzqfa2KmLC/view',
      },
      {
          name: 'F.A.Q. - Julio 2024',
          link: 'https://blog.myl.cl/wp-content/uploads/2024/07/FAQ-GDS.pdf',
      },
      {
          name: 'F.A.Q. - Diciembre 2023',
          link: 'https://blog.myl.cl/wp-content/uploads/2023/12/Documento-de-Preguntas-Frecuentes-MyL-Furia-Extendido-Diciembre2023.pdf',
      },
      {
          name: 'F.A.Q. - Enero 2023',
          link: 'https://blog.myl.cl/wp-content/uploads/2023/01/FAQ-ROMA.pdf',
      }
    ],
    documents: [
      {
          name: 'Documento Actualizado de Reglas (D.A.R.) - Julio 2024',
          link: 'https://drive.google.com/file/d/1DfwWgBAqdCpZZNDdQMB5XltZmn5T6lBL/view',
      },
      {
          name: 'Reworks LBF2026',
          link: 'https://blog.myl.cl/todas-las-cartas-rework-de-leyendas-bloque-furia-2026/',
      },
      {
          name: 'Aclaraciones LBF2026',
          link: 'https://blog.myl.cl/aclaraciones-y-los-ultimos-spoilers/',
      },
      {
          name: 'Cartas nuevas LBF2026',
          link: 'https://blog.myl.cl/spoiler-leyendas-bloque-furia-2026/',
      }
    ],
  },
];

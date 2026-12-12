export const examples = {
  projects: [
    {
      title: 'The Fitting Room',
      category: 'Interaction design',
      summary: 'A walk-through atelier for exploring clothes in 3D.',
      year: '2026',
      description: 'A virtual fitting room where visitors can walk around a garment and see how its silhouette changes from every angle.',
      tools: ['Three.js', 'CLO 3D', 'Blender'],
      thumbnail: {src: 'illustrations/atelier.webp', alt: 'Inside the virtual fashion studio'}
    },
    {
      title: 'A Garden in Motion',
      category: 'Creative coding',
      summary: 'A Persian miniature garden that blooms as you scroll.',
      year: '2025',
      description: 'An illustrated landscape that unfolds as the reader scrolls. Each flower follows its own rhythm, inspired by the gardens of Persian miniature paintings.',
      tools: ['JavaScript', 'SVG'],
      thumbnail: {src: 'illustrations/garden.webp', alt: 'A miniature garden of cypress trees and painted hills'}
    },
    {
      title: 'From Tile to Textile',
      category: 'Surface design',
      summary: 'Scarf patterns inspired by the geometry of Persian arches.',
      year: '2025',
      description: 'A collection of scarf patterns drawn from the geometry of tiled doorways. Each repeat begins with a single motif, rotated and reflected across the fabric.',
      tools: ['Illustrator', 'CLO 3D'],
      thumbnail: {src: 'illustrations/door.webp', alt: 'Turquoise and gold tilework around a Persian arch'}
    }
  ],
  research: [
    {
      title: 'How do people judge fit in a virtual dressing room?',
      status: 'In Progress',
      year: '2026',
      abstract: 'A comparison of still images and interactive 3D views asks which visual cues help shoppers judge sleeve length, ease and fabric drape.'
    },
    {
      title: 'Cutting patterns with less fabric waste',
      status: 'Research Proposal',
      year: '2026',
      abstract: 'Could a pattern layout algorithm reduce offcuts while respecting grain direction and matching prints across seams? This study would compare computer-generated layouts with hand-placed patterns.'
    }
  ]
};

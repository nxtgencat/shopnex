/**
 * The About page's copy.
 *
 * This is the storefront's own editorial content, not merchant data: the shop's pages table is empty, and a storefront that
 * renders an About link has to have something true to say behind it. Product, collection and image data stay dynamic — this
 * file is only words, and every claim in it is about the process the artwork on the site is made by.
 *
 * Keeping it in one module rather than inside the component means the copy can be reviewed, corrected and translated without
 * reading JSX, and a future admin editor can replace this one import.
 */

export interface AboutSection {
  id: string
  /** The small uppercase label above the heading. */
  label: string
  title: string
  paragraphs: string[]
}

export const ABOUT_INTRO = {
  label: 'About',
  title: 'Made slowly, by hand',
  lead:
    'Srishti Artlier is a small print studio. Every piece is designed in-house, printed one layer at a time from plant-based plastic, and finished by hand before it is packed.',
}

/** Three numbers that are about the process rather than about sales. */
export const ABOUT_STATS = [
  { value: '100%', label: 'Plant-derived PLA', note: 'Corn starch and sugarcane, not petroleum' },
  { value: '0.2 mm', label: 'Layer height', note: 'Fine enough to hold a moulded edge' },
  { value: '1 by 1', label: 'Finished by hand', note: 'Sanded, inspected and packed individually' },
]

export const ABOUT_SECTIONS: AboutSection[] = [
  {
    id: 'material',
    label: 'The material',
    title: 'PLA — eco-conscious 3D printing',
    paragraphs: [
      'PLA (polylactic acid) is a plant-derived material made from renewable resources such as corn starch and sugarcane. Unlike the petroleum plastics behind most decorative objects, it starts as a crop.',
      'It is known for fine detailing, a lightweight structure and a smooth finish, which is what lets a sketch become a piece with an actual edge, an actual curve and an actual weight in the hand.',
      'Nature-inspired material, precision-crafted design. The material is the reason the detail is possible; the precision is what makes it worth looking at.',
    ],
  },
  {
    id: 'process',
    label: 'The process',
    title: 'From a sketch to a parcel',
    paragraphs: [
      'Every piece begins as a digital model. The silhouette is drawn, then the ribs, reliefs and base are modelled so the object sits level and reads clearly from every angle.',
      'The model is sliced into layers and printed. The first layers are checked before the print continues, because a shape that is wrong at the bottom is wrong all the way up.',
      'Supports are removed, edges are sanded and fine details are inspected under a work light. Nothing leaves the studio without being held.',
    ],
  },
  {
    id: 'care',
    label: 'Living with it',
    title: 'Care, and what to expect',
    paragraphs: [
      'PLA is stable at room temperature and comfortable in a normal room, but it softens in a hot car and should not go in a dishwasher or a microwave. Wipe it with a soft, damp cloth.',
      'Because each piece is printed and finished by hand, small variations in surface and tone are part of the object rather than a fault. Two pieces from the same model are siblings, not copies.',
      'Small-batch means small runs: a colour or a size can be unavailable for a while, and it comes back when the studio prints it again.',
    ],
  },
]

/** The footer of the page: the contact details the shop already publishes, as a closing block. */
export const ABOUT_CONTACT = {
  label: 'Say hello',
  title: 'Questions, commissions, wholesale',
  body:
    'For a custom size, a colour you have not seen, or a shop that would like to stock the work, write to the studio. Every message is read by the person who makes the pieces.',
}

/** The material card in the product page and on the About page. */
export const PLA_BADGE = {
  label: 'PLA',
  title: 'Plant-derived PLA',
  note: 'Lightweight · Detailed finish',
  tagline: 'Crafted with precision. Inspired by nature.',
  points: ['Eco-conscious material', 'Precision layering', 'Renewable resource'],
}

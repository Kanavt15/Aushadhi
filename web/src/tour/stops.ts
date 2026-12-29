import type { Topic } from '../notes'
import type { PlantId } from '../plants'
import type { PlantPart } from '../plants/schema'

export interface Stop {
  plant: PlantId
  /** What this stop shows about the garden. Facts about the plant come only from its notes. */
  title: string
  says: string
  part: PlantPart | null
  /** Notes of the plant, found by words that are in them. */
  notes: [topic: Topic, words: string][]
}

/** Once around the pond, through all six parts of the garden. */
export const STOPS: readonly Stop[] = [
  {
    plant: 'tulsi', part: 'leaf', title: 'The altar in the middle',
    says: 'Every note here has a circle. A full circle means that people were tested, a half circle means mixed evidence, and an empty circle means that nobody was.',
    notes: [['people', 'blood glucose levels'], ['tradition', 'earaches']],
  },
  {
    plant: 'turmeric', part: 'root', title: 'The part that is used is under the ground',
    says: 'When an answer is about a root, the garden opens the ground to show it.',
    notes: [['people', 'arthritis'], ['risks', 'liver injury']],
  },
  {
    plant: 'brahmi', part: 'leaf', title: 'Two plants, one name',
    says: 'People call this plant Brahmi, and also the one next to it, Centella asiatica. When a question says only “Brahmi”, the garden asks which one you mean.',
    notes: [['tradition', 'enhance memory'], ['risks', 'heart rates']],
  },
  {
    plant: 'neem', part: 'leaf', title: 'Old use is not proof',
    says: 'An empty circle also stands for traditional use. It tells you what people have done for a long time, not whether it works or is safe.',
    notes: [['tradition', 'chewing sticks'], ['risks', 'encephalopathy']],
  },
  {
    plant: 'arjuna', part: 'bark', title: 'Studies do not always agree',
    says: 'The garden shows results that disappoint as well as results that please.',
    notes: [['people', 'no significant difference'], ['people', 'reduced frequency']],
  },
  {
    plant: 'giloy', part: 'stem', title: 'Risks come first',
    says: 'Ask about a medicine, a pregnancy or an operation, and the known risks are shown before anything else.',
    notes: [['risks', 'hypoglycemia'], ['risks', 'suspected to be due to the herb']],
  },
  {
    plant: 'methi', part: 'leaf', title: 'How good is the study?',
    says: 'Even a review of many studies can rest on weak ones. Open the source under a note to read the exact words.',
    notes: [['people', 'lipid profiles'], ['people', 'quality and heterogeneity']],
  },
  {
    plant: 'ashwagandha', part: 'root', title: 'Now ask your own question',
    says: 'The yellow box is always there. Try “Does ashwagandha help people sleep?”, and compare the answer with the two notes below.',
    notes: [['people', 'sleep quality'], ['risks', 'cholestatic hepatitis']],
  },
]

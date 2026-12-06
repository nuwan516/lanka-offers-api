/** Fixed Stage-1 feedback questionnaire (no Play Store redirect). */
export type FeedbackQuestionType = 'single' | 'text';

export interface FeedbackQuestionOption {
  id: string;
  label: string;
}

export interface FeedbackQuestion {
  id: string;
  type: FeedbackQuestionType;
  required: boolean;
  prompt: string;
  options?: FeedbackQuestionOption[];
  maxLength?: number;
}

export const FEEDBACK_QUESTIONS: FeedbackQuestion[] = [
  {
    id: 'usefulness',
    type: 'single',
    required: true,
    prompt: 'How useful are the bank card offers on Lanka Offers?',
    options: [
      { id: 'very', label: 'Very useful' },
      { id: 'somewhat', label: 'Somewhat useful' },
      { id: 'not', label: 'Not useful yet' },
    ],
  },
  {
    id: 'wishlist',
    type: 'single',
    required: true,
    prompt: 'What should we add next?',
    options: [
      { id: 'shops', label: 'Local shop and restaurant offers' },
      { id: 'events', label: 'Events and activities' },
      { id: 'both', label: 'Both shops and events' },
      { id: 'enough', label: 'Bank offers are enough for me' },
    ],
  },
  {
    id: 'comment',
    type: 'text',
    required: false,
    prompt: 'Anything else we should know? (optional)',
    maxLength: 500,
  },
];

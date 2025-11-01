import { PlusIcon } from 'lucide-react'
import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

const limits = [
  ['No live call help', 'It does not listen to real calls or whisper lines to you during them.'],
  [
    'No multi-turn roleplay yet',
    'Each rep is one answer and one follow-up, not a full conversation.',
  ],
  [
    'Not a replacement for people',
    'It sharpens answers. A manager or a mock interviewer still matters.',
  ],
]

const faqs = [
  [
    'Do I need an account?',
    'No. Your first answer runs as a guest. Add an email afterwards if you want to keep your history.',
  ],
  [
    'Is it free?',
    'Yes. Salesly is MIT licensed. With local models through Ollama it costs nothing beyond your hardware; with your own OpenRouter key an answer costs about a cent.',
  ],
  [
    'How is the score calculated?',
    'The model picks a level for each criterion and quotes your answer. Code checks the quotes and computes the score from the levels.',
  ],
  [
    'Do I have to use my voice?',
    'No. Text works just as well. Voice adds pace, fillers and pauses, and the microphone is only requested when you choose it.',
  ],
  [
    'Where does my data go?',
    'Into the Supabase database the app runs on. With a local model, text answers can stay on your machine. Voice answers go to a hosted speech-to-text service unless you turn voice off.',
  ],
]

export function LimitsAndFaq() {
  return (
    <section aria-labelledby="limits-title" className="bg-sunken border-border border-y">
      <Reveal className="mx-auto grid max-w-6xl gap-16 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
        <div className="grid content-start gap-8">
          <SectionHeading id="limits-title" eyebrow="Honest limits" title="What it does not do." />
          <ul className="grid gap-5">
            {limits.map(([title, body]) => (
              <li key={title} className="grid gap-0.5 border-l-2 border-(--input) pl-4">
                <span className="text-body text-fg font-medium">{title}</span>
                <span className="text-small text-muted">{body}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid content-start gap-8">
          <SectionHeading id="faq-title" eyebrow="Questions" title="Before you start." />
          <div className="border-border border-b">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group border-border border-t">
                <summary className="text-body text-fg flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
                  {question}
                  <PlusIcon
                    aria-hidden
                    className="text-muted size-4 shrink-0 transition-transform duration-180 ease-out group-open:rotate-45"
                  />
                </summary>
                <p className="text-small text-muted -mt-1 max-w-[60ch] pb-5">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  )
}

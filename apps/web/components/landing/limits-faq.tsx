import { PlusIcon } from 'lucide-react'
import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

const limits = [
  ['No live call help', 'It does not listen to real calls or whisper lines to you during them.'],
  [
    'One moment at a time, not a live roleplay yet',
    'Each rep is one line from the buyer, your answer, and their next line to try. A full back-and-forth call is not built yet.',
  ],
  [
    'Not a replacement for people',
    'It sharpens what you say. Call reviews with your manager and real calls still matter.',
  ],
]

const faqs = [
  [
    'Who is it for?',
    'SDRs and BDRs, account executives, sales engineers and founders selling technical products: software, AI models and APIs, data, security, developer tools and cloud.',
  ],
  [
    'Does it know my product?',
    'You give it a name and one line about what it does when you start. Scenarios put your product into the buyer’s lines; the rubric and the scoring never change with it.',
  ],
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
    'It is recommended, since these are phone calls, but not required: typing works too. Voice adds pace, fillers and pauses, and the microphone is only requested when you choose it.',
  ],
  [
    'Where does my data go?',
    'Into the Supabase database the app runs on. With a local model, text answers can stay on your machine. Voice answers go to a hosted speech-to-text service unless you turn voice off.',
  ],
]

export function LimitsAndFaq() {
  return (
    <section aria-labelledby="limits-title" className="bg-sunken">
      <Reveal className="mx-auto grid max-w-6xl gap-16 px-5 py-10 sm:px-8 lg:grid-cols-2 lg:py-14">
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

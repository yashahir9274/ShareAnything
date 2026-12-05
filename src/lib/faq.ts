/**
 * Questions and answers: shown on /faq (all), on the home page (the first few), and sent to search engines
 * as FAQPage structured data. Each answer starts with the direct answer in its first sentence, because that's
 * the part search results and AI assistants quote. Keep every claim true to what the app does.
 */
export type Faq = { question: string; answer: string };

export const FAQS: Faq[] = [
  {
    question: "What is ShareAnything?",
    answer:
      "ShareAnything is a free online notepad you can share with a link. Pick a name for your note, write, and send the address; anyone who opens it can read and edit with you live, chat beside the note, and add files.",
  },
  {
    question: "Is ShareAnything free?",
    answer: "Yes, ShareAnything is free to use. There's no plan to choose and nothing to install.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No, there's no sign-up and no login. You choose a display name for the chat the first time you use it, and it's remembered on your device only.",
  },
  {
    question: "How do I share a note?",
    answer:
      "Send its link. Every note lives at its own address (shareanything.top/ followed by the name you picked), and anyone who opens that address sees the note and can edit it. Use the share button in the note to copy the link.",
  },
  {
    question: "Who can see my note?",
    answer:
      "Anyone who has the link, or guesses the name, can open a note that has no password. For anything private, pick a long, unusual name or lock the note with a password. Notes are never listed anywhere and are hidden from search engines.",
  },
  {
    question: "How do I protect a note with a password?",
    answer:
      "Open the note and choose Protect, then set a password. The password is checked on the server, so the note's text, files and chat stay hidden until someone enters it. You can also have the note lock again after a time you pick, from 5 minutes up to 30 days.",
  },
  {
    question: "Can several people edit the same note at once?",
    answer:
      "Yes. Everyone with the note open sees changes as they're typed, and people writing at the same moment all keep their edits. You can see who's online and talk in the note's chat.",
  },
  {
    question: "How do I copy text from my phone to my computer?",
    answer:
      "Open the same note on both devices. Type or paste on your phone, and the text appears on your computer straight away (and the other way round). Short names such as your-name-clipboard are easy to type on both.",
  },
  {
    question: "How big can files be?",
    answer:
      "Each file can be up to 100 MB, and a note can hold up to 500 MB in up to 300 files. Images, video, audio, PDFs and code get a preview; anything else can be downloaded.",
  },
  {
    question: "Can I send someone a single file?",
    answer:
      "Yes. Every file gets its own share page with a link, a QR code and a download button. That link works for anyone who has it until the file is deleted, even if the note itself has a password.",
  },
  {
    question: "Can I install ShareAnything as an app?",
    answer:
      "Yes. On a phone, use your browser's Add to Home Screen; on a computer, use the install button in the address bar. The app keeps your recent notes and can show notifications for new messages and files. On iPhone and iPad, notifications only work after adding it to the Home Screen.",
  },
  {
    question: "Can search engines or AI assistants read my notes?",
    answer:
      "No. Notes and files are marked as not for indexing and are blocked for crawlers. Only the public pages that explain ShareAnything, like this one, can be found in search.",
  },
  {
    question: "Is there a size limit for the text?",
    answer:
      "A note's text can be up to about 4 MB, which is far more than most documents. Images and videos you add are stored as files, so they don't count toward it.",
  },
  {
    question: "Do notes and files expire?",
    answer:
      "No. Notes and files stay until someone deletes them. To have a whole note removed from the server, email contact@shareanything.top with its link.",
  },
  {
    question: "Is ShareAnything end-to-end encrypted?",
    answer:
      "No. The connection to the site uses HTTPS, but notes are stored on the ShareAnything server without end-to-end encryption. A password controls who the server sends a note to; don't use it as a vault for secrets.",
  },
];

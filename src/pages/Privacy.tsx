import LegalPage from "@/components/LegalPage";

const Privacy = () => (
  <LegalPage
    title="Privacy policy"
    sections={[
      ["Who we are", "Text2Voice is run by Enatingal Ltd. For any privacy question or request, email saiddirie@enatingal.com."],
      ["What we store", "Your email address and sign-in details; your plan; how many generations and characters you use each day; and your generation history, which includes the text you submitted and the audio made from it. We also keep your email address to allow one free trial per person, even if an account is removed."],
      ["Who processes it", "Vercel hosts the website and server, and its database provider, Neon, stores accounts and data. The text you submit is sent through Vercel AI Gateway to OpenAI to generate speech. Stripe handles payments; we do not see or store your card number. These providers may process data outside the UK."],
      ["Documents you upload", "PDF, Word and text files are read in your browser. The file itself is not uploaded; the extracted text is sent only when you generate speech, and is then kept in your history."],
      ["Why we use it", "To provide the service you signed up for (contract), to keep it secure and prevent abuse (legitimate interests), and to meet legal duties such as tax records."],
      ["Cookies and advertising", "Your browser keeps what is needed to keep you signed in and remember your settings. The site loads Google AdSense, and Google may use cookies or similar technology to show and measure ads. You can manage ad personalisation at adssettings.google.com."],
      ["How long we keep it", "History stays until you delete it. Account data stays until you ask us to delete your account. Payment records are kept as long as tax law requires."],
      ["Your rights", "You can ask to see, correct, export or delete your data, or object to how it is used, by emailing us. You can also complain to the UK Information Commissioner's Office (ico.org.uk)."],
      ["Children", "The service is not intended for children under 13."],
    ]}
  />
);

export default Privacy;

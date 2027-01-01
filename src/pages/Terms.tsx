import LegalPage from "@/components/LegalPage";

const Terms = () => (
  <LegalPage
    title="Terms of use"
    sections={[
      ["The service", "Text2Voice, run by Enatingal Ltd, turns text you provide into AI-generated speech."],
      ["Your account", "Keep your sign-in details private. You are responsible for what is done with your account."],
      ["Your content", "You keep your rights in your text. Only submit text you have the right to use. You may use the audio you make, including commercially, provided you follow these terms and OpenAI's usage policies."],
      ["Not allowed", "Do not use the service to impersonate people, deceive, harass, break the law, or attempt to get around usage limits or security."],
      ["AI voices", "When you share the audio, make clear to listeners that the voice is AI-generated and not a human."],
      ["Plans and payment", "The free trial lasts 7 days and includes 10,000 characters. There is one trial per email address. Paid plans include a monthly character allowance that renews on your billing date; unused characters do not carry over. Paid plans renew monthly until cancelled. You can cancel at any time from Manage subscription on the Pricing page."],
      ["Availability", "We try to keep the service running but cannot promise it will always be available or error-free. Check important audio before you rely on it."],
      ["Liability", "Nothing here limits rights you have by law as a consumer, or liability that cannot legally be limited. Otherwise we are not liable for indirect loss."],
      ["Law and contact", "These terms are governed by the law of England and Wales. Contact saiddirie@enatingal.com."],
    ]}
  />
);

export default Terms;

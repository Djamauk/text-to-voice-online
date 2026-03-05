

## Mr.Text-to-Speech Studio -- Feature & Functionality Report

### Current Features Inventory

**1. Authentication System**
- Email/password sign-up and sign-in with Zod validation
- Email verification required before accessing the app
- Resend verification email capability
- 30-minute inactivity session timeout with 5-minute warning
- Protected routes redirect unauthenticated users

**2. Core TTS Engine**
- Text input with 4,096-character limit and live counter
- 6 OpenAI voices: Alloy, Echo, Fable, Onyx, Nova, Shimmer
- Playback speed slider (0.25x to 4x)
- Server-side speech generation via OpenAI API (edge function)
- HTML5 audio player with play/pause/stop controls
- MP3 download capability

**3. Language Support**
- 24 supported languages with TTS capability (English, Arabic, French, Spanish, German, Portuguese, Italian, Dutch, Polish, Russian, Japanese, Korean, Chinese, Hindi, Turkish, Vietnamese, Thai, Indonesian, Swedish, Czech, Romanian, Ukrainian, Greek, Hebrew)
- 3 unsupported languages with text input only (Amharic, Oromo, Somali)
- Automatic language detection from typed text using Unicode pattern matching
- Auto-selection of detected language when typing non-English text (5+ characters)
- Unsupported language warnings disable the generate button

**4. Subscription & Billing (Stripe)**
- 3 tiers: Free ($0, 10/day), Basic ($9.99/mo, 20/day), Pro ($24.99/mo, 50/day)
- Stripe Checkout for new subscriptions
- Stripe Customer Portal for subscription management
- Stripe webhooks for real-time subscription status sync (comprehensive event coverage)
- Subscription badge in header with plan display

**5. Quota Management**
- Server-side quota enforcement via `check_and_increment_usage` database function
- Daily quota display in header (desktop) and mobile banner
- Quota resets at midnight UTC
- Upgrade prompts when quota is exhausted

**6. Analytics Dashboard**
- Today's usage / remaining quota
- Current plan display
- All-time generation count and character count
- Average generations per day, most active day, avg characters per generation
- Last 7 days activity breakdown
- Subscription details for paid users
- Upgrade CTA for free users

**7. Security**
- RLS on all tables (profiles, subscriptions, tts_usage)
- JWT verification on all edge functions
- SECURITY DEFINER functions for quota operations
- Server-side input validation
- No client-side secrets exposure

**8. UI/UX**
- Dark theme with teal/cyan accent (custom design system)
- Responsive layout with mobile-specific quota banner
- Step-by-step wizard flow (5 steps)
- Toast notifications for all user actions
- Loading states and error handling throughout

---

### Improvement Plan

The following improvements are organized by priority and impact:

**Priority 1 -- Core UX Gaps**

1. **Audio History / Generation Log**: Users currently lose all generated audio on page refresh. Add a history panel that stores recent generations (text snippet, voice, date, audio link) in the database so users can replay and re-download past outputs.

2. **Password Reset Flow**: The auth page has no "Forgot Password?" link. Add a password reset flow using the built-in auth recovery mechanism.

3. **Voice Preview Samples**: Users cannot hear what each voice sounds like before generating. Add short pre-recorded sample clips for each voice so users can preview before committing a quota credit.

**Priority 2 -- Feature Enhancements**

4. **Dark/Light Theme Toggle**: The app is locked to dark mode. Add a theme toggle using `next-themes` (already installed) so users can switch to a light theme.

5. **Text Templates / Presets**: Provide starter text templates (e.g., "greeting," "narration," "announcement") to help new users get started quickly without needing to compose text.

6. **Batch Generation**: Allow users to paste multiple paragraphs and generate them as separate audio clips, or combine them into one longer file. This would be especially useful for longer content.

7. **SSML Support**: For power users, add optional SSML markup support to control pauses, emphasis, and pronunciation for finer speech control.

**Priority 3 -- Technical & Operational**

8. **Usage Charts on Analytics Page**: The analytics page shows raw numbers but no visual charts. Add line or bar charts (recharts is already installed) for daily usage trends over the last 30 days.

9. **Mobile Navigation Improvements**: The header currently hides subscription badge, analytics link, and quota on mobile. Add a mobile hamburger menu or bottom navigation bar to expose these features on small screens.

10. **Error Retry Logic**: When TTS generation fails due to a transient error, the user must manually retry. Add automatic retry with exponential backoff for network failures.

11. **Accessibility Audit**: Add ARIA labels to the voice selection buttons, language selector, and speed slider. Ensure keyboard navigation works for all interactive elements. The voice selection grid uses raw `<button>` elements without `aria-pressed` or `role="radio"`.

12. **Rate Limiting on Auth**: The auth form has no client-side rate limiting or CAPTCHA. Repeated failed login attempts are not throttled beyond what the backend provides.

These improvements would strengthen the product across usability, feature depth, and technical robustness. The Priority 1 items address the most impactful user-facing gaps; Priority 2 adds competitive features; Priority 3 hardens the technical foundation.


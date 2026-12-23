export const BMTC_SUBSCRIPTION_URL = 'https://bookmytestcenter.com/#Subscription';
export const BMTC_CONTACT_URL = 'https://bookmytestcenter.com/#contactSection';

export const BMTC_FACTS_RECORD = {
  url: 'https://bookmytestcenter.com/#subscription-and-contact',
  title: 'BookMyTestCenter subscription plans and contact details',
  content: `BookMyTestCenter (BMTC) subscription plans, as listed on the official website:
- Silver: ₹5,000 for 1 year.
- Gold: ₹10,000 for 2 years, with a 5% discount.
- Platinum: ₹15,000 for 3 years, with a 10% discount.
- Prices include 18% GST.
- All three plans list unlimited centres and bookings, dedicated support, and a verified badge. Gold and Platinum also include e-invoice access, news feeds, and notifications for upcoming exams.
- Subscription page: ${BMTC_SUBSCRIPTION_URL}

Official BMTC contact details:
- Email: info@bookmytestcenter.com or info@testpanindia.com.
- Phone: +91 9801 47334; +91 99588 08021; +91 11 2852 0481; +91 11 4246 8200.
- Corporate office: 1390/7, 2nd Floor, (Above MTNL Exchange), Pankha Road, Nangal Raya, New Delhi - 110046, India.
- Contact page: ${BMTC_CONTACT_URL}

Source: https://bookmytestcenter.com/`,
  source_domain: 'bookmytestcenter.com',
  page_depth: 0,
  source_type: 'curated-site-facts'
};

const SUBSCRIPTION_QUERY =
  /\bsubscription(?:s)?\b|\bsubscribe\b|\bpricing\b|\bprices?\b|\bcosts?\b|\bfees?\b|\bpackages?\b|\bplans?\b/i;
const CONTACT_QUERY =
  /\bcontact\b|\breach\b|\bemail\b|\bphone\b|\bcall\b|\bsupport\b|\bcustomer service\b|\bget in touch\b|\bsampark\b|\bhelpline\b/i;

export function getBmtcFactsAnswer(query, hinglish = false) {
  const text = String(query || '');
  const asksSubscription = SUBSCRIPTION_QUERY.test(text);
  const asksContact = CONTACT_QUERY.test(text);
  const sections = [];

  if (asksSubscription) {
    sections.push(hinglish
      ? `Haan, BMTC ke subscription plans hain (official website par listed):\n\n- **Silver:** ₹5,000 / 1 saal\n- **Gold:** ₹10,000 / 2 saal (5% discount)\n- **Platinum:** ₹15,000 / 3 saal (10% discount)\n\nPrices mein 18% GST shamil hai. Teeno plans mein unlimited centres aur bookings, dedicated support, aur verified badge shamil hain. Gold aur Platinum mein e-invoice, news feeds, aur upcoming exams ke notifications bhi listed hain.\n\n[Subscription details dekhein](${BMTC_SUBSCRIPTION_URL})`
      : `Yes. BMTC lists three subscription plans:\n\n- **Silver:** ₹5,000 for 1 year\n- **Gold:** ₹10,000 for 2 years (5% discount)\n- **Platinum:** ₹15,000 for 3 years (10% discount)\n\nPrices include 18% GST. All three plans list unlimited centres and bookings, dedicated support, and a verified badge. Gold and Platinum also list e-invoice access, news feeds, and notifications for upcoming exams.\n\n[View BMTC subscription details](${BMTC_SUBSCRIPTION_URL})`
    );
  }

  if (asksContact) {
    sections.push(hinglish
      ? `Aap BMTC se **info@bookmytestcenter.com** ya **info@testpanindia.com** par email kar sakte hain. Phone: **+91 9801 47334**, **+91 99588 08021**, **+91 11 2852 0481**, ya **+91 11 4246 8200**.\n\n[BMTC Contact Us page](${BMTC_CONTACT_URL})`
      : `You can contact BMTC by email at **info@bookmytestcenter.com** or **info@testpanindia.com**, or call **+91 9801 47334**, **+91 99588 08021**, **+91 11 2852 0481**, or **+91 11 4246 8200**.\n\n[BMTC Contact Us page](${BMTC_CONTACT_URL})`
    );
  }

  return sections.length ? sections.join('\n\n') : null;
}

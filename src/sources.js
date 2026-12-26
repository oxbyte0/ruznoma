'use strict';
/* Every place outside data may come from. The page asks by name; it cannot pass an address of its own,
   except an RSS feed, whose answer is handed over only when it is a feed. */
const MIN = 6e4;
const HOUR = 36e5;
const whole = (x, max) => (Number.isInteger(x) && x >= 1 && x <= max ? x : null);

// the only words job sites are ever asked for; the same as in web/js/topics.js
const JOBS = ['software engineer', 'cyber security', 'data analyst', 'system administrator', 'designer', 'marketing manager', 'business development', 'accountant', 'project manager', 'recruiter', 'nurse', 'teacher', 'internship', 'research scientist', 'mechanical engineer', 'architect', 'legal counsel', 'logistics', 'agriculture', 'restaurant', 'writer', 'beauty', 'video editor', 'technician', 'customer support', 'remote assistant'];

// keep: how long an answer is used without asking again. robots: a web page, so its robots.txt is read first.
const SOURCES = {
  rates: { keep: 6 * HOUR, url: ({ date } = {}) => (/^\d{4}-\d\d-\d\d$/.test(date) ? `https://nbt.tj/en/kurs/export_xml.php?date=${date}&export=xmlout` : null) },
  coins: { keep: 30 * MIN, url: () => 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether,binancecoin,solana,ripple,tron,dogecoin,cardano,litecoin,the-open-network&vs_currencies=usd&include_24hr_change=true' },
  prayer: { keep: 12 * HOUR, robots: true, url: () => 'https://shuroiulamo.tj/tj/namaz' },
  posts: { keep: 6 * HOUR, robots: true, url: () => 'https://quranreflect.com/' },
  himalayas: { keep: 12 * HOUR, url: ({ q } = {}) => (JOBS.includes(q) ? 'https://himalayas.app/jobs/api/search?q=' + encodeURIComponent(q) + '&sort=recent' : null) },
  jobicy: { keep: 12 * HOUR, url: ({ q } = {}) => (JOBS.includes(q) ? 'https://jobicy.com/api/v2/remote-jobs?count=100&tag=' + encodeURIComponent(q) : null) },
  recitation: { keep: 90 * 24 * HOUR, gap: 1000, url: ({ reciter, surah } = {}) => (whole(reciter, 400) && whole(surah, 114) ? `https://api.qurancdn.com/api/qdc/audio/reciters/${reciter}/audio_files?chapter=${surah}` : null) },
  // the first five characters of a SHA-1; the answer lists hundreds of endings, padded so its size says nothing
  leaks: { secret: true, gap: 200, daily: 2000, headers: { 'Add-Padding': 'true' }, url: ({ head } = {}) => (/^[0-9A-F]{5}$/.test(head) ? 'https://api.pwnedpasswords.com/range/' + head : null) },
  rss: { keep: 2 * HOUR, custom: true, url: ({ url } = {}) => (typeof url === 'string' && url.length < 600 ? url : null), only: (text) => /^[\s\ufeff]*(<\?xml|<!--|<rss|<feed|<rdf:RDF)/i.test(text) && /<(rss|feed|rdf:RDF)[\s>]/i.test(text.slice(0, 5000)) },
};

module.exports = { SOURCES, JOBS };

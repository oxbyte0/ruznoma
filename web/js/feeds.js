/* What the page has before anything was loaded: nothing. News, jobs, prices and posts belong to others and are not part of the program;
   they come from their sites, are checked on the way in (NEWS.check) and shown only as text. */
const NOTHING = { at: '2000-01-01T00:00:00Z', items: [] }, FEEDS = { news: NOTHING, jobs: NOTHING, coins: NOTHING, posts: NOTHING };

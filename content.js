console.log('Amazon BSR Helper: loaded');

async function injectUIPanel() {
    const html = chrome.runtime.getURL('panel/panel.html');
    const res = await fetch(html);
    const panelHTML = await res.text();

    const wrapper = document.createElement('div');
    wrapper.innerHTML = panelHTML;
    document.body.prepend(wrapper);
    document.body.style.paddingTop = '66px';

    console.log('UI panel injected');
}
injectUIPanel();

function isSearchPage() {
    return document.querySelector('#search') !== null;
}

function getProductCards() {
    return Array.from(
        document.querySelectorAll('div[data-component-type="s-search-result"]')
    );
}

function resetCardsVisualState() {
    const cards = getProductCards();
    for (const card of cards) {
        card.style.display = '';
        card.style.opacity = '';
    }
}

function getProductUrl(card) {
    const link = card.querySelector('a.a-link-normal.s-no-outline');
    if (!link) return null;

    const href = link.href;
    const url = new URL(href);

    if (url.pathname.startsWith('/sspa/click')) {
        const encodedTarget = url.searchParams.get('url');
        if (!encodedTarget) return null;

        const targetPath = decodeURIComponent(encodedTarget);
        const dpMatch = targetPath.match(/\/dp\/([A-Z0-9]{10})/i);
        if (!dpMatch) return null;

        return `${url.origin}${dpMatch[0]}`;
    }

    const dpMatch = url.pathname.match(/\/dp\/[A-Z0-9]{10}/);
    if (!dpMatch) return null;

    return `${url.origin}${dpMatch[0]}`;
}

async function fetchWithTimeout(url, timeout = 7000) {
    return Promise.race([
        fetch(url),
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), timeout)
        ),
    ]);
}

async function fetchProductDetails(url) {
    let res;
    try {
        res = await fetchWithTimeout(url, 7000);
    } catch (e) {
        console.warn('Request timeout or fail:', url);
        return null;
    }

    if (!res || !res.ok) {
        console.warn('Bad response', url, res?.status);
        return null;
    }

    let html = '';
    try {
        html = await Promise.race([
            res.text(),
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('html_timeout')), 3000)
            ),
        ]);
    } catch (e) {
        console.warn('HTML read timeout:', url);
        return null;
    }

    if (
        html.includes('Robot Check') ||
        html.includes('automated access') ||
        html.includes('captcha') ||
        html.length < 2000
    ) {
        console.warn('Anti-bot page detected:', url);
        return null;
    }

    const doc = new DOMParser().parseFromString(html, 'text/html');

    const asin = extractField(doc, 'ASIN');
    const bsr = extractField(doc, 'Best Sellers Rank');
    const date = extractField(doc, 'Date First Available');

    return { asin, bsr, date };
}

function extractField(doc, labelText) {
    const containersSelectors = [
        '#detailBullets_feature_div',
        '#productDetails_detailBullets_sections1',
        '#productDetails_techSpec_section_1',
        '#productDetails_techSpec_section_2',
        '#prodDetails',
    ];

    let container = null;
    for (const sel of containersSelectors) {
        container = doc.querySelector(sel);
        if (container) break;
    }
    if (!container) container = doc.body;

    const rows = container.querySelectorAll('tr, li');
    for (const row of rows) {
        const rowText = row.innerText.replace(/\s+/g, ' ').trim();
        const lower = rowText.toLowerCase();

        if (lower.startsWith(labelText.toLowerCase())) {
            const parts = rowText.split(':');
            if (parts.length > 1) {
                return parts.slice(1).join(':').trim();
            }
        }

        const labelNode = row.querySelector(
            'th, span.a-text-bold, span.a-size-base'
        );
        if (
            labelNode &&
            labelNode.innerText.toLowerCase().includes(labelText.toLowerCase())
        ) {
            let valueNode =
                labelNode.nextElementSibling ||
                row.querySelector('td:nth-child(2)') ||
                labelNode.parentElement.nextElementSibling;

            if (valueNode) {
                return valueNode.innerText.replace(/\s+/g, ' ').trim();
            }
        }
    }

    const text = container.innerText;
    const pattern = new RegExp(
        labelText.replace(/\s+/g, '\\s*') + '[^\\S\\r\\n]*:?\\s*([^\\n]+)',
        'i'
    );
    const match = text.match(pattern);
    if (match) {
        return match[1].trim();
    }

    return null;
}

function renderMetrics(card, details) {
    if (!details) return;

    let block = card.querySelector('.ext-bsr-block');
    if (!block) {
        block = document.createElement('div');
        block.className = 'ext-bsr-block';
        card.prepend(block);
    }

    block.innerHTML = `
    <div>ASIN: ${details.asin || '—'}</div>
    <div>BSR: ${details.bsr || '—'}</div>
    <div>Date: ${details.date || '—'}</div>
  `;
}

const BRAND_BLACKLIST = [
    'disney',
    'marvel',
    'star wars',
    'mademark',
    'harry potter',
    'pixar',
    'sanrio',
    'elite authentics',
    'barbie',
    'batman',
    'jeff dunham',
    'cj grips',
    'breakingt',
    'spongebob',
    'squarepants',
    'ballpark mvp',
    'dc comics',
    'looney tunes',
    'super mario',
    'pokemon',
    'star trek',
    'stranger things',
    'fallout',
    'mtv',
    'beetlejuice',
    'south park',
    'peanuts',
    'hello kitty',
    'miraculous',
    'jeep',
    'gypsy queen',
    'the rolling stones',
    'transformers',
    'new line cinema',
    'sagittarius gallery',
    'scooby-doo',
    'official high school fan gear',
    'pink floyd',
    'nickelodeon',
    'care bears',
    'teenage mutant ninja turtles',
    'nintendo',
    'dungeons & dragons',
    'the beatles',
    'sonic the hedgehog',
    'rick and morty',
    'yellowstone',
    'amazigreek',
    'jurassic park',
    'the simpsons',
    'the summer i turned pretty',
    'minions',
    'despicable me',
    'avatar',
    'hazbin hotel',
    'license champs',
    'strawberry shortcake',
    '20th century television',
    'def leppard',
    'slipknot',
    'naruto',
    'dodge',
    'the ghoulish garb',
    'betty boop',
    'naruto shippuden',
    'billie eilish',
    'bob marley',
    'sesame street',
    'warner bros',
    'superman',
    'coors',
    'game of thrones',
    'adventure time',
    'hot wheels',
    'garfield',
    'peppa pig',
    'cartoon network',
    'dr seuss',
    'supernatural',
    'wonder woman',
    'minecraft',
    'brandon sanderson',
    'tupac shakur',
    'shrek',
    'ghostbusters',
    'aliens',
    'fanprint',
    'wednesday',
    'ted lasso',
    '20th century fox',
    'juice wrld',
    'fender',
    'nasa',
    'coca-cola',
    'my singing monsters',
    'black sabbath',
    'born',
    'gilmore girls',
    'campus lab',
    'nikitea',
    'power rangers',
    'friends',
    'suicide squad',
    'my little pony',
    'huebucket',
    'backstreet boys',
    'random galaxy',
    'trolls band together',
    'attack on titan',
    'gudetama',
    'pantera',
    'the legend of zelda',
    'ryno sports',
    'rocky',
    'the boys',
    'ufc',
    'rolling stones',
    'nbc',
    'friday the 13th',
    'harley quinn',
    'tom and jerry',
    'queen',
    'monsterverse',
    'jaws',
    'candy moon design',
    'mötley crüe',
    'ghost',
    'ac/dc',
    'beavis and butt-head',
    'mortal kombat',
    'venley',
    'aerosmith',
    'cobra kai',
    'good funny gifts',
    'brave new look',
    'steven universe',
    'amazon essentials',
    'the office',
    'kiss',
    'walking dead',
    'lainey wilson',
    'invincible',
    'death note',
    'iron maiden',
    'jurassic world',
    'price is right',
    'nascar',
    'barbie the movie',
    'american girl',
    'scarface',
    "guns n' roses",
    'the golden girls',
    'halloween',
    'jelly roll',
    'calhoun',
    'unicorn academy',
    'weezer',
    'magic the gathering',
    'fortnite',
    'goshwow',
    'popfunk',
    'murder apparel',
    'the flash',
    'top gun',
    'san',
    'bleach',
    'the flintstones',
    'bon jovi',
    'misfits official',
    'good omens',
    'wizard of oz',
    'megadeth',
    'five finger death punch',
    'mean girls',
    'green day',
    'willie nelson',
    'elvis presley',
    'pennywise',
    'roblox',
    'terraria',
    'foreigner',
    'spice girls',
    'thundercats',
    'space jam',
    'beach boys',
    'courage the cowardly dog',
    'universal monsters',
    'izi pod',
    'morgan wallen',
    'journey',
    'barney',
    'justice league',
    'imagine dragons',
    'pollia design',
    'pepsi',
    'fall out boy',
    'the powerpuff girls',
    'a nightmare on elm street',
    'pabst blue ribbon',
    'killer klowns from outer space',
    'bratz',
    "trick 'r treat",
    'giant step design co.',
    'nate bargatze',
    'house of the dragon',
    'aaliyah',
    'justin bieber',
    'custom army designs',
    'boy scouts of america',
    'seinfeld',
    'ozzy osbourne',
    'seamheaded apparel',
    'ram',
    'ford',
    'smokey bear',
    'the goonies',
    'bridgerton',
    'stephen wright photography',
    'falling in reverse',
    'jimi hendrix',
    'the lord of the rings',
    'nature magick',
    'cuphead',
    'back to the future',
    'my melody',
    'monster high',
    'the expanse',
    'duke',
    'steven rhodes',
    'lost gods',
    'pink panther',
    'john wayne',
    'hardy',
    'twisters',
    '20th century studios',
    'freddy vs jason',
    'freddie mercury',
    'angry birds',
    'invader zim',
    "gabby's dollhouse",
    'kamen rider',
    "st. jude children's research hospital",
    'andrew lloyd webber',
    'lil wayne',
    "kellogg's",
    'paw patrol',
    'marilyn monroe',
    'capcom',
    'schoolhouse rock',
    'ice nine kills official',
    'kirby',
    'bush official',
    'novelty merch',
    'slayer official',
    'motörhead official',
    'wizarding world',
    'tronic tees',
    'thomas & friends',
    'rugrats',
    'aqua teen hunger force',
    'jojo siwa',
    'hooters',
    'gremlins',
    'kane brown',
    'julie and the phantoms',
    'animal crossing',
    'daisy jones & the six',
    'dune london',
    'united states postal service',
    'rainbow brite',
    'primotees',
    'i prevail',
    'bad company',
    'ateez',
    'simon fowler photography',
    'red shirt friday',
    'sacred originals',
    'modelo',
    'jim shorts',
    'ghost official',
    'hasbro',
    'momophone',
    'the big bang theory',
    'attack on titan season 3',
    'stone temple pilots official',
    'cbs',
    'selena quintanilla',
    'monopoly',
    'how to train your dragon',
    'blackpink',
    'the addams family',
    'lady gaga',
    'muhammad ali',
    'green lantern',
    'billy joel',
    'impractical jokers',
    "child's play",
    'the offspring',
    'gojira',
    'dude perfect',
    'blippi',
    'tyler childers',
    'dreamworks - she-ra',
    'octonauts',
    'holly hobbie',
    'post malone',
    'masha and the bear',
    'polly pocket',
    'oh boy love it',
    'oasis',
    'vintage halloween',
    'neil degrasse tyson',
    'willy wonka',
    'greta van fleet',
    'descendents',
    'cannibal corpse',
    'the pink panther',
    'ed',
    'edd n eddy',
    'funko',
    'daria',
    'donkey kong',
    'boyz n the hood',
    'lucas the spider',
    'slayer',
    'the three stooges',
    'corona extra',
    'heartstopper',
    'overwatch',
    'dreamworks trolls',
    'elite authentic',
    'nancy drew games',
    'coors light',
    'united states navy',
    'bravo tv',
    'cocomelon',
    'jimbeels',
    'boston celtics',
    'queens of the stone age',
    'universal destinations & experiences',
    "three's company gear",
    'everard smith photography',
    'birdorable',
    'espn',
    'childless cat ladies',
    'halloween horror nights',
    "zack snyder's justice league",
    'monsters and martians',
    'santa cruz california',
    'shinedown',
    'pompompurin',
    'legend of zelda',
    'honda',
    'nature magick adventure quotes',
    'the who',
    'bud light',
    'scorpions',
    'emily the strange',
    'teen titans',
    'mopar enthusiast',
    'buffy the vampire slayer',
    'united states space force',
    'splatoon',
    'iron maiden official',
    'korn',
    'run--dmc',
    'nsync',
    'community',
    'sex pistols',
    'endless summer',
    'tow lives matter',
    'u.s navy',
    'we bare bears',
    'parks and recreation',
    'pierce the veil',
    'the princess bride',
    'rancid',
    'lynyrd skynyrd',
    'chucky',
    'my hero academia',
    'pan am',
    "dreamworks gabby's dollhouse",
    'godzilla minus one',
    'the black crowes',
    'lucas & friends',
    'usps',
    'nike',
    'patriot issue',
    'atari',
    'paula abdul',
    'i love ny',
    'lamb of god',
    'megan moroney',
    'chuck e. cheese',
    'incubus',
    'kentucky fried chicken',
    'jackass',
    'attack on titan season 3',
    'blaze and the monster machines',
    'david bowie',
    'boston college',
    "jojo's bizarre adventure",
    'curious george',
    'junji ito',
    'michelob ultra',
    'g. i. joe',
    'frida kahlo',
    'twin peaks',
    'elton john',
    'h.e.r.',
    'elf',
    'bandai namco entertainment',
    'vincent trinidad art',
    'godzilla',
    'pikmin',
    'lagersted creations',
    'cbgb',
    "ferris bueller's day off",
    'the last of us',
    'operation ivy',
    'mario kart',
    'anne cha art',
    'social distortion',
    'l.o.l. surprise!',
    'breast cancer awareness',
    'the clash official',
    'dark souls',
    'mopar',
    'nashville music city',
    'aloha attire',
    'godzilla vs kong',
    'alkaline trio',
    'avril lavigne',
    'pbr professional bull riders',
    'wwe',
    'call of duty',
    '311',
    'skybound entertainment',
    'popeye and olive oyl',
    'dreamworks kung fu panda',
    'nerf',
    'aspca',
    'houston cougars',
    'space geeks',
    'marilyn manson official',
    'the smurfs',
    'new york knicks',
    'always stylish mama',
    'monster high - alumni',
    'very hungry caterpillar',
    'rit',
    'bandai namco entertainment',
    'rod stewart',
    'letterkenny',
    'kodak',
    'explore academy',
    'marilyn manson',
    'school spirit',
    'borderlands',
    'keroppi',
    'diary of a wimpy kid',
    'marvel legends',
    'pinkfong',
    'kpop demon hunters',
    'lyriclyfe',
];

function normalizeForSearch(text) {
    if (!text) return '';
    return text
        .toLowerCase()
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[^a-z0-9+&]/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function extractBrand(card) {
    const db = card.getAttribute('data-brand');
    if (db) return db.toLowerCase();

    const h5 = card.querySelector('h5 span, h5 a');
    if (h5) return h5.innerText.trim().toLowerCase();

    const byline = card.querySelector(
        '.a-color-secondary .a-size-base-plus, .a-color-secondary .a-size-base'
    );
    if (byline) return byline.innerText.trim().toLowerCase();

    return '';
}

async function runWithPool(items, worker, poolSize = 4) {
    const executing = new Set();

    for (const item of items) {
        const p = worker(item).finally(() => executing.delete(p));
        executing.add(p);

        if (executing.size >= poolSize) {
            await Promise.race(executing);
        }
    }

    await Promise.all(executing);
}

function cardPassesFilters(details, settings) {
    const bsrLimit = settings.filter_bsr ?? null;
    const daysLimit = settings.filter_days ?? null;

    const bsr = extractBSRNumber(details.bsr);
    const days = extractDaysAgo(details.date);

    if (bsrLimit !== null) {
        if (bsr !== null && bsr > bsrLimit) {
            return false;
        }
    }

    if (daysLimit !== null) {
        if (days !== null && days > daysLimit) {
            return false;
        }
    }

    return true;
}

function isBlacklistedBrand(card, blacklist) {
    const brand = extractBrand(card);
    if (!brand) return false;

    const b = normalizeForSearch(brand);

    for (const raw of blacklist) {
        const item = normalizeForSearch(raw);
        if (!item) continue;

        const words = b.split(' ');
        if (words.includes(item)) return true;

        if (item.includes(' ') && b.includes(item)) return true;
    }

    return false;
}

function getGridItem(card) {
    return card.closest(
        ".sg-col-4-of-12, .sg-col-4-of-16, .sg-col-4-of-20, .sg-col-4-of-24, [class*='sg-col']"
    );
}

function getGridItem(card) {
    const slot = document.querySelector(
        'div.s-main-slot.s-result-list.s-search-results'
    );
    if (!slot) return card;

    let node = card;
    while (node && node !== slot) {
        if (node.parentElement === slot) {
            return node;
        }
        node = node.parentElement;
    }

    return card;
}

// MAIN CYCLE
async function processCards() {
    const cards = getProductCards();
    if (!cards.length) return;

    const [settings, isEnabled] = await Promise.all([
        new Promise((res) =>
            chrome.storage.local.get(
                [
                    'filter_bsr',
                    'filter_days',
                    'hide_blacklist',
                    'sort_enabled',
                    'sort_direction',
                ],
                res
            )
        ),
        getState(),
    ]);

    // PROCESSING OF ALL CARDS (BSR / date / blacklist)
    await runWithPool(
        cards,
        async (card) => {
            let url = null;

            try {
                url = getProductUrl(card);
                if (!url) return;

                const details = await fetchProductDetails(url);

                if (!details) {
                    card.style.opacity = '0.4';
                    return;
                }

                const numericBsr = extractBSRNumber(details.bsr);
                if (numericBsr !== null) {
                    card.dataset.extBsr = String(numericBsr);
                } else {
                    delete card.dataset.extBsr;
                }

                if (isEnabled) {
                    renderMetrics(card, details);
                }

                if (!cardPassesFilters(details, settings)) {
                    card.style.display = 'none';
                    return;
                }

                if (
                    settings.hide_blacklist &&
                    isBlacklistedBrand(card, BRAND_BLACKLIST)
                ) {
                    card.style.display = 'none';
                    return;
                }
            } catch (e) {
                console.error('Error processing card:', url, e);
                card.style.opacity = '0.3';
            }
        },
        4
    );

    // ================================
    //            SORTING
    // ================================
    if (!settings.sort_enabled) {
        return;
    }

    console.log('Sorting cards by BSR...');

    const slot = document.querySelector(
        'div.s-main-slot.s-result-list.s-search-results'
    );
    if (!slot) {
        console.warn('Results slot not found!');
        return;
    }

    const itemsForSort = [];

    for (const card of cards) {
        if (card.style.display === 'none') continue;

        const gridItem = getGridItem(card);
        if (!gridItem) continue;

        const bsr = card.dataset.extBsr
            ? Number(card.dataset.extBsr)
            : Infinity;
        itemsForSort.push({ gridItem, bsr });
    }

    if (!itemsForSort.length) {
        console.error('Nothing to sort (no visible cards)');
        return;
    }

    itemsForSort.sort((a, b) => {
        const A = a.bsr ?? Infinity;
        const B = b.bsr ?? Infinity;

        return settings.sort_direction === 'asc' ? A - B : B - A;
    });

    itemsForSort.forEach((item, index) => {
        item.gridItem.style.order = String(index);
    });

    const widgets = slot.querySelectorAll('.s-widget');

    widgets.forEach((widget) => {
        const text = widget.innerText || '';
        const hasNeedHelp = /Need help\?/i.test(text);
        const isResults = /Results/i.test(text);

        if (isResults) return;

        if (hasNeedHelp) {
            widget.style.order = '999998';
            widget.style.marginTop = '130px';
            return;
        }

        widget.style.order = '999999';
    });
}

function extractBSRNumber(bsrText) {
    if (!bsrText) return null;
    const match = bsrText.match(/#?([\d,]+)/);
    return match ? Number(match[1].replace(/,/g, '')) : null;
}

function extractDaysAgo(dateStr) {
    if (!dateStr) return null;

    const d = new Date(dateStr);
    if (isNaN(d)) return null;

    const now = new Date();
    const diff = now - d;
    return Math.floor(diff / (1000 * 60 * 60 * 24));
}

async function runExtension() {
    if (!isSearchPage()) return;

    console.log('Extension running...');

    resetCardsVisualState();
    clearMetrics();

    await processCards();
}

document.addEventListener('ext-apply-filters', () => {
    runExtension();
});

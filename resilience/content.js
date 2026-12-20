/* What Resilience says: the kit, the situations and where each piece of advice comes from. No logic beyond choosing words.
   Every function is given a (the household's answers) and L (what is known about the area), both prepared in app.js. */
'use strict';
const BR = 'https://beready.campaign.gov.uk/', HAZ = BR + 'be-informed-about-hazards/', CMO = 'https://www.gov.uk/government/publications/public-health-advice-from-uk-cmos-during-a-national-power-outage';
const SRC = {
  list: ['UK government: Be Ready checklist', BR + 'be-ready-for-emergencies/'], power: ['Be Ready: power cuts', HAZ + 'power-cuts/'], water: ['Be Ready: water outages', HAZ + 'water-supply-interruptions-or-outages/'],
  phones: ['Be Ready: phone and broadband outages', HAZ + 'phone-broadband-outages/'], flood: ['Be Ready: flooding', HAZ + 'flooding/'], travel: ['Be Ready: transport disruption', BR + 'be-ready-for-emergencies/transport-disruption-and-delays/'], cold: ['Be Ready: cold weather', HAZ + 'cold-weather-snow-ice/'],
  food: ['Food Standards Agency: food safety in a power cut', 'https://www.food.gov.uk/safety-hygiene/food-safety-in-a-power-cut-advice-for-consumers'], cmo: ['UK Chief Medical Officers: advice for a national power outage', CMO],
  ofwat: ['Ofwat: supply interruptions', 'https://www.ofwat.gov.uk/households/supply-and-standards/supply-interruptions/'], ofcom: ['Ofcom: staying connected in severe weather', 'https://www.ofcom.org.uk/phones-and-broadband/vulnerable-customers/stay-connected-in-severe-weather'],
  masts: ['Ofcom: Connected Nations 2026, mast backup power in section 4', 'https://www.ofcom.org.uk/siteassets/resources/documents/research-and-data/multi-sector/infrastructure-research/connected-nations-2026/connected-nations-uk-report-2026.pdf'],
  pmr: ['Ofcom: PMR446 walkie-talkies', 'https://www.ofcom.org.uk/siteassets/resources/documents/manage-your-licence/business-radio/business-radio-guidance/ir_2009_analogue_and_digita1.pdf'], cb: ['Ofcom: CB radio', 'https://www.ofcom.org.uk/spectrum/radio-equipment/citizens-band-radio'], srd: ['Ofcom: short-range devices, which covers text radios', 'https://www.ofcom.org.uk/spectrum/radio-equipment/short-range-devices'],
  ham: ['Radio Society of Great Britain: Foundation licence', 'https://rsgb.org/main/clubs-training/for-students/foundation/'], o2: ['O2: how O2 Satellite works', 'https://www.o2.co.uk/help/products-and-services/offers-and-extras/o2-satellite'], sos: ['Apple: Emergency SOS via satellite', 'https://support.apple.com/en-gb/101573'], sat: ['Apple: where Messages via satellite works', 'https://support.apple.com/en-gb/120930'],
  arwen: ['UK government: Storm Arwen review', 'https://www.gov.uk/government/news/uk-government-orders-network-operators-to-improve-storm-responses--2'], eowyn: ['NIE Networks: Storm Éowyn update', 'https://www.nienetworks.co.uk/news/article/2025/storm-eowyn-update'],
  wells: ['Tunbridge Wells Borough Council: major incident status lifted, December 2025', 'https://tunbridgewells.gov.uk/news/2025/december/major-incident-status-lifted'],
  scot: ['Ready Scotland: emergency kit', 'https://ready.campaign.gov.scot/emergency-kit'], ni: ['nidirect: household emergency kit', 'https://www.nidirect.gov.uk/articles/household-emergency-kit'], wales: ['Welsh Government: how to prepare for emergencies', 'https://www.gov.wales/how-prepare-emergencies'],
};
const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const DAYS = 3; // what the government asks every home to be ready for
const litres = a => a.people * 3 * DAYS;

/* ---------- the kit ---------- */
const KIT = [
  { id: 'water', g: 'Eat and drink', n: 'Bottled water', q: a => `${litres(a)} litres: 3 a day for each of you, for ${DAYS} days. That is about ${Math.ceil(litres(a) / 2)} large bottles and weighs ${litres(a)} kg, so buy it a few at a time.`, why: a => `Pumps and treatment works need electricity, and burst mains happen too. Delivered water can take a day to arrive.${a.baby ? ' Formula, bottles and pets need extra on top.' : a.pets ? ' Your pets need extra on top.' : ''}`, src: 'water' },
  { id: 'food', g: 'Eat and drink', n: 'Food you can eat cold', q: a => `Three days of meals${a.people > 1 ? ` for ${a.people === 2 ? 'both' : `all ${a.people}`} of you` : ''}. Tins of beans, fish, fruit and vegetables, oat bars, crackers, nut butter. Pick things you already like and rotate them.`, why: () => 'Electric hobs, ovens and microwaves stop without power, and so do many gas ovens. Food that’s ready to eat works whatever you cook on.', src: 'power' },
  { id: 'opener', g: 'Eat and drink', n: 'A tin opener', q: () => 'One that works by hand.', why: () => 'The tins are no use without it.', src: 'list' },
  { id: 'baby', g: 'Eat and drink', n: 'Ready-to-feed formula, nappies and wipes', on: a => a.baby, q: a => `Enough for ${DAYS} days at your usual feeds.`, why: () => 'Powdered formula has to be made with freshly boiled water, which you may not have. Ready-to-feed cartons need nothing.', src: 'power' },
  { id: 'pets', g: 'Eat and drink', n: 'Pet food and water', on: a => a.pets, q: a => `${DAYS} days’ worth, and a carrier or lead where you can find it.`, why: () => 'They rely on the same taps and shops as you do.', src: 'list' },
  { id: 'torch', g: 'Light and news', n: 'A torch and spare batteries', q: a => a.people > 1 ? 'One to start with. One each is easier.' : 'One, kept where you could find it in the dark.', why: () => 'Torches are safer than candles, and using your phone as a torch drains it when you need it for calls.', src: 'power' },
  { id: 'radio', g: 'Light and news', n: 'A battery or wind-up FM radio', q: (a, L) => L.radio4 ? `For your area, try ${L.radio4.f} FM for Radio 4 and ${L.radio2.f} FM for Radio 2${L.tune ? `. Locally, try ${L.tune}` : ''}. Write these on it.` : 'Write your local frequencies on it.', why: () => 'If the internet and TV are down, news comes by radio. In a national power cut, official health advice would go out on Radio 2 and Radio 4.', src: 'cmo' },
  { id: 'bank', g: 'Light and news', n: 'A power bank, kept charged', q: () => 'One that fills your phone at least once. Top it up when the clocks change.', why: () => 'Your phone is your map, torch and way of calling 999, so it is worth keeping alive.', src: 'list' },
  { id: 'cash', g: 'Light and news', n: 'Some cash', q: () => 'A small amount in notes and coins. The government gives no figure, so choose what would cover a few days of basics.', why: () => 'Card machines and cash machines need power and a connection.', src: 'power' },
  { id: 'warm', g: 'Warmth and health', n: 'Blankets or sleeping bags, and warm layers', q: a => `Enough for ${a.people > 1 ? a.people === 2 ? 'both of you' : `all ${a.people} of you` : 'you'} to sleep in a cold room.`, why: (a, L) => ({ gas: 'Gas boilers need electricity to run, so the heating goes off with the lights.', electric: 'Electric heating goes off with the lights.', oil: 'Oil boilers need electricity to run, so the heating goes off with the lights.', stove: 'A stove keeps one room warm. The others will get cold.' })[a.heat], src: 'power' },
  { id: 'meds', g: 'Warmth and health', n: 'Your regular medicines', on: a => a.meds, q: () => 'A few days in hand. Ask for repeats in good time: they can take up to five working days.', why: (a, L) => L.near.pharmacy ? `Your nearest pharmacy on our map is ${L.walk(L.near.pharmacy)}, but it may be shut or unable to see your prescription.` : 'Pharmacies may be shut or unable to see your prescription.', src: 'list' },
  { id: 'device', g: 'Warmth and health', n: 'A plan for your medical equipment', on: a => a.device, q: () => 'Ask your care team or supplier what to do in a power or water cut, and write it down.', why: () => 'They can tell you how long batteries last, whether you can have spares, and who to ring.', src: 'power' },
  { id: 'aid', g: 'Warmth and health', n: 'A first aid kit', q: () => 'Plasters, dressings, antiseptic and painkillers.', why: () => 'You can handle small injuries at home when services are stretched.', src: 'list' },
  { id: 'wash', g: 'Warmth and health', n: 'Soap, wet wipes, hand sanitiser and toilet roll', q: a => `Enough for ${DAYS} days.`, why: () => 'Wipes save water. For hands, soap and water works better than sanitiser, so keep the sanitiser for when there is neither.', src: 'list' },
  { id: 'bags', g: 'Warmth and health', n: 'Strong bin bags and a washing-up bowl', q: () => 'A roll of bags and any large bowl.', why: () => 'One bowl of soapy water can wash everyone’s hands for days. The bags are for the rare case where toilets can’t be used.', src: 'cmo' },
  { id: 'paper', g: 'On paper', n: 'Phone numbers and medicines, written down', q: () => 'Use the plan on this site: print it and fill it in by hand.', why: () => 'Most of us know very few numbers by heart, and a flat phone takes the rest with it.', src: 'phones' },
  { id: 'docs', g: 'On paper', n: 'Copies of ID and insurance', q: () => 'In a waterproof bag you could pick up quickly.', why: () => 'If you had to leave in a hurry, these are the slowest things to replace.', src: 'list' },
  { id: 'car', g: 'On the move', n: 'A box in the car', on: a => a.car, q: () => 'Torch, blanket, water, snacks, phone lead, first aid kit, hi-vis, jump leads and a shovel.', why: () => 'If a road closes ahead of you, it is usually safer to stay with the car and wait.', src: 'travel' },
  { id: 'scot', g: 'Also suggested in Scotland', n: 'Spare keys, spare glasses, a whistle, and a pencil and paper', on: (a, L) => L.n === 'S', q: () => 'In the same waterproof bag as your documents.', why: () => 'Ready Scotland adds these to the UK list. They are small things that are hard to borrow.', src: 'scot' },
];

/* ---------- what stops, and what carries on ---------- */
const SYS = { light: 'Lights', heat: 'Heating', cook: 'Cooking', fridge: 'Fridge and freezer', tap: 'Tap water', loo: 'Toilet', mobile: 'Mobile', web: 'Home internet', pay: 'Cards', go: 'Buses and trains', road: 'Roads', shop: 'Shops' };
const WHEN = ['First hour', 'First few hours', 'First night', 'Day 2', 'Day 3', 'Afterwards'];
// Each step: off and maybe (what has stopped, what might), say (what it is like), act (what to do, why, and which kit item it uses).
const hot = L => L.low !== null && L.low >= 16; // a warm spell, when the job is keeping cool
const chill = (a, L) => hot(L) ? { t: 'Watch for anyone overheating', w: 'Tiredness, a headache, heavy sweating or feeling sick are the early signs. Move them somewhere cool, give them a drink and sponge them with water. If they aren’t better in 30 minutes, get medical help.' }
  : { t: 'Know the signs of someone getting too cold', w: `Shivering, cold skin, slurred speech or confusion.${a.baby ? ' A baby may go floppy, quiet and sleepy, or refuse to feed.' : ''} Wrap them up, cover their head, give a warm drink if they’re awake, and get medical help.` };
const drink = a => `Aim for about two litres each a day.${a.baby ? ' A child under two who isn’t breastfed needs about one litre, and formula counts. Breastfed babies feed as usual.' : ''}`;
const others = (a, L) => ({ t: 'Knock on a neighbour’s door', w: 'Someone nearby may need a torch, a blanket or just news. Agree to look in again.' });

const SITS = [
  { id: 'power', q: 'What if the power went off?', short: 'Power cut', tease: 'Lights, heating, cooking and Wi-Fi', cats: ['pharmacy', 'supermarket', 'hall', 'library'], night: 1, src: ['power', 'food', 'ofcom', 'cmo'],
    calm: (a, L) => L.n === 'N' ? 'Most power cuts are local and over quickly. Storm Éowyn in January 2025 was the exception: it cut off 285,000 homes and businesses in Northern Ireland, and the last of them were due to be reconnected about ten days later.' : 'Most power cuts are local and over quickly. Even in Storm Arwen, which cut off around a million homes in 2021, more than nine in ten were back within two days.',
    also: (a, L) => L.n === 'N' ? ['eowyn'] : ['arwen'],
    steps: (a, L) => [
      { off: `light heat web fridge${a.heat === 'gas' || a.heat === 'stove' ? '' : ' cook'}`, maybe: `mobile tap${a.heat === 'gas' || a.heat === 'stove' ? ' cook' : ''}`, say: `The lights, the Wi-Fi and the fridge stop together. ${a.heat === 'stove' ? 'Your stove still works.' : a.heat === 'gas' ? 'So does the heating, because a gas boiler needs electricity.' : 'So does the heating.'}`, act: [
        { t: 'Look outside', w: 'If your neighbours are dark too, it is the network. If it is only you, check your fuse box. Stay well away from any fallen power line: electricity can jump gaps.' },
        { t: `Report it: ${L.power.call}`, w: L.n === 'N' ? 'NIE Networks runs the cables everywhere in Northern Ireland.' : `105 is free and puts you through to ${L.power.name || 'your local network'}, whoever sends your bill.` },
        { t: 'Turn off irons, ovens and heaters, and unplug the TV and computer', w: `Nothing is left hot by accident, and a surge can’t damage them when the power returns.${a.device ? ' Leave medical equipment as its supplier has told you to.' : ''}` },
        { t: 'Find the torch and leave the fridge shut', w: 'A closed fridge stays cold for about four hours.', k: 'torch' }] },
      { off: `light heat web fridge${a.heat === 'gas' || a.heat === 'stove' ? '' : ' cook'}`, maybe: `mobile tap pay shop${a.heat === 'gas' || a.heat === 'stove' ? ' cook' : ''}`, say: 'The fridge is warming up and some phone masts may be running down.', act: [
        { t: 'Eat from the fridge first', w: `Then the freezer, then the cupboard, so less is wasted.${a.baby ? ' Babies, young children, older people and anyone pregnant, breastfeeding or with a weak immune system should skip chilled ready-to-eat food after four hours without power.' : ' After four hours, anyone who is pregnant, breastfeeding, older, very young or has a weak immune system should skip chilled ready-to-eat food.'}`, k: 'food' },
        { t: 'Put your phone on low power and plug it into the power bank', w: 'Keep it for calls. If you dial 999, your phone uses any network it can find.', k: 'bank' },
        { t: 'Fill a few bottles while the tap still runs', w: 'In some places water is pumped by electricity, so it may slow down later.', k: 'water' },
        ...(a.landline ? [{ t: 'Keep the landline for emergencies', w: 'A digital landline needs power. If it’s your only way to ring 999, or you have a personal alarm, ask your provider now about a free backup.' }] : []),
        { t: 'Turn on the radio', w: L.radio4 ? `Try ${L.tune || `${L.radio4.f} FM for Radio 4`}.` : 'Try your BBC local station.', k: 'radio' }] },
      { off: 'light heat cook web fridge', maybe: 'mobile tap pay shop', dark: 1, say: L.low !== null ? `Tonight’s forecast low where you are is ${L.low}°C. ${L.low < 8 ? 'Your home will cool slowly, so get warm before you feel cold.' : hot(L) ? 'It’s a warm night, so the job is keeping cool.' : 'Add a layer early, and check on babies and older people.'}` : 'Your home cools slowly, so get warm before you feel cold.', act: [
        ...(hot(L) ? [{ t: 'Keep the heat out', w: 'Shut curtains on the sunny side by day. Open windows when it’s cooler outside than in, and sleep in the coolest room.' }] : [{ t: 'Choose one room and all move in', w: 'Shut the doors to the others, close the curtains and put a towel along the bottom of the door.' },
        { t: 'Wear several thin layers and share blankets', w: 'Keep your feet off the floor, where the air is coldest, and get up and move every hour.', k: 'warm' }]),
        chill(a, L),
        { t: 'Never bring a barbecue, camping stove or generator indoors', w: 'They give off carbon monoxide, which you can’t see or smell and which can kill. If you burn anything for heat, fit a carbon monoxide alarm and let air in.' },
        others(a, L)] },
      { off: 'light heat cook web', maybe: 'mobile tap pay shop fridge', say: 'A half-full freezer has reached its limit of about a day. A full one lasts about two.', act: [
        { t: 'Find somewhere warm with a socket', w: `${L.say('library', 'hall')} Councils sometimes open places like these, so check the radio before you walk.` },
        ...(a.device || a.meds ? [{ t: 'Check your medicines and equipment', w: `Anything kept in the fridge may need replacing. Ring ${L.n === 'N' ? 'your pharmacist or GP' : '111 or your pharmacist'}.`, k: a.device ? 'device' : 'meds' }] : []),
        { t: 'Use cash if cards are down', w: 'Some shops stay open and take notes and coins.', k: 'cash' },
        { t: L.n === 'N' ? 'Tell NIE Networks if someone at home relies on electricity for their health' : `Ask ${L.power.name || 'your network'} about extra help`, w: L.n === 'N' ? 'Their Medical Customer Care Register is for homes with equipment that needs power.' : 'If you are on the Priority Services Register, they can contact you and may be able to send support.' }] },
      { off: 'light heat cook web fridge', maybe: 'mobile tap pay shop', say: 'You’re into the cupboard food now. Three days is what the government asks every home to be ready for, so that support can reach those who need it most first.', act: [
        { t: 'Think about going somewhere with power', w: 'If family or friends have it, a night or two there is a sensible plan. Tell a neighbour where you are.' },
        { t: 'Let the freezer go', w: 'Bin what has thawed, unless you can cook it right through today. Hard cheese, butter, eggs and whole fruit and vegetables are usually still fine if they look and smell normal.', k: 'food' },
        ...(L.low !== null && L.low <= -2 ? [{ t: 'Stay in, and keep moving', w: 'In hard frost the advice is to go out only if you have to. Stretch or walk about every hour.' }] : [{ t: 'Use the daylight', w: `${L.sun ? `At this time of year it is light from about ${L.sun[0]} to ${L.sun[1]}. ` : ''}Do the jobs that need to be seen, and save the torch for later.` }])] },
      { say: 'The lights are back. Ten minutes now makes next time easier.', act: [
        { t: 'Ask what you are owed', w: L.n === 'N' ? 'Keep a note of dates and costs, and check with NIE Networks whether any payment is being offered.' : 'Networks owe compensation for many long cuts. Keep a note of dates and ask yours.' },
        { t: 'Reset clocks, heating timers and alarms', w: 'Plug things back in one at a time.' },
        { t: 'Check the freezer', w: 'If food has thawed, don’t refreeze it raw.' },
        { t: 'Replace what you used', w: 'Charge the power bank and change the torch batteries.', k: 'bank' }] }] },

  { id: 'water', q: 'What if the taps ran dry?', short: 'No water', tease: 'Drinking, washing, cooking and toilets', cats: ['supermarket', 'convenience', 'hall', 'water'], src: ['water', 'ofwat', 'cmo', 'wells'],
    calm: () => 'Most interruptions are burst mains that are fixed within hours. Some go on longer: in December 2025, thousands of homes around Tunbridge Wells were without drinking water for about two weeks.',
    steps: (a, L) => [
      { off: 'tap', maybe: 'loo heat', say: 'The kettle won’t fill. The toilet cistern has one flush left in it.', act: [
        { t: `Look at ${L.water.name}’s website or ring them`, w: `They run your supply, and their website shows known problems.${L.water.call ? ` The number is ${L.water.call}.` : ''}` },
        { t: 'Save what is already in the house', w: 'The cold water in the kettle, jugs and ice cubes all count. Don’t use the last flush yet.' },
        { t: 'Set aside the bottled water for drinking', w: `At three litres each, your ${a.people > 1 ? 'household needs' : 'day needs'} ${a.people * 3} litres a day.`, k: 'water' }] },
      { off: 'tap', maybe: 'loo heat shop', say: 'Bottled water sells out quickly nearby. You don’t need to queue if you have some in.', act: [
        { t: 'Set up one bowl of soapy water for hands', w: 'Everyone can share it for the whole time, unless someone has an upset stomach. Then give them their own.', k: 'bags' },
        { t: 'Flush with water you wouldn’t drink', w: 'Rain from a water butt or a bucket of old bathwater works. Pour it straight into the pan.' },
        { t: L.n === 'N' ? 'Ask about the NI Water customer care register' : 'Ask about the Priority Services Register', w: L.n === 'N' ? 'It is for people who depend on water for their daily care.' : 'If you can’t collect water because of age, illness or a small baby, the company can bring it to you.' }] },
      { off: 'tap', maybe: 'loo heat shop', dark: 1, say: 'You have washed up in a mug of water and nobody minded.', act: [
        { t: 'Eat food that needs no water', w: 'Leave pasta and rice for another day and use paper plates if you have them.', k: 'food' },
        { t: 'Use the soapy bowl first, sanitiser second', w: 'Soap and water cleans hands better. Showers can wait, but clean hands before food can’t.', k: 'wash' },
        ...(a.baby ? [{ t: 'Open the ready-to-feed formula', w: 'It’s the safest choice. If you only have powder, boil bottled water first, let it cool for no more than 30 minutes, then make up the feed. Check the label for less than 200 mg of sodium and 250 mg of sulphate a litre.', k: 'baby' }] : [])] },
      { off: 'tap', maybe: 'loo heat shop', say: L.duty ? `By now ${L.water.name} should be getting at least 10 litres per person per day to you, for washing and cooking as well as drinking. That is ${a.people * 10} litres for your household.` : `${L.water.name} should have said where you can collect bottled water.`, act: [
        { t: 'Find the collection point', w: `${L.water.name} will choose it on the day, often a car park or leisure centre. It will be on their website and local radio.`, k: 'radio' },
        { t: `Work out how to carry ${L.duty ? a.people * 10 : a.people * 3} litres`, w: `It weighs ${L.duty ? a.people * 10 : a.people * 3} kg. ${a.car ? 'Take the car, or' : 'Take'} a wheeled suitcase or shopping trolley, or make more than one trip.${a.stairs ? ' Remember the stairs at your end, and share the load.' : ''}` },
        { t: 'Collect for someone else too', w: 'One trip can cover an older neighbour as well.' }] },
      { off: 'tap', maybe: 'loo shop', say: 'Schools, cafés and surgeries may shut, because they need water too.', act: [
        { t: 'Check whether you need to boil it', w: 'When taps restart, the company may ask you to boil water before drinking. Follow their notice.' },
        { t: 'Keep drinking', w: `People cut back without noticing. ${drink(a)} Squash and fizzy drinks count.`, k: 'water' },
        others(a, L)] },
      { say: 'The tap coughs, then runs. It may look cloudy or brown at first.', act: [
        { t: 'Run the cold tap nearest your stopcock', w: 'Usually the kitchen. Leave it until it clears, and ring the company if it doesn’t.' },
        { t: 'Restock the water', w: 'Put it somewhere cool and dark and write the date on it.', k: 'water' }] }] },

  { id: 'phones', q: 'What if phones and the internet went down?', short: 'No signal', tease: 'Calls, maps, cards and getting help', cats: ['police', 'fire', 'ambulance', 'hospital'], src: ['phones', 'ofcom', 'masts', 'pmr', 'cb', 'srd', 'ham', 'o2', 'sos', 'sat'],
    calm: () => 'Outages are usually short or affect one network. Two or three things decided in advance make them much easier to sit out.',
    // what reaches other people when the networks can't: [what, what it is good for, its limits]
    more: { t: 'Radios and satellite: what works without the phone network', lead: 'Most homes don’t need any of this. A meeting place, and a neighbour who will knock on the door of someone you worry about, need no battery at all. If you’d like a backup as well, these are the choices.', rows: [
      ['Walkie-talkies', 'For family on nearby streets. Look for PMR446, which needs no licence.', 'Often a kilometre or less in a town, so test yours on the real route.'],
      ['CB radio', 'For a few miles, and further from high ground. It needs no licence.', 'Both homes need a set and an aerial, and anyone can listen.'],
      ['Text radios, such as Meshtastic', 'Short texts, passed from one small radio to the next. They need no licence on the UK setting.', 'They only reach as far as other people’s radios can pass them on.'],
      ['Amateur radio', 'For much longer distances.', 'You need to pass a short exam and get a licence, and so does the person at the other end.'],
      ['A satellite messenger or satellite phone', 'For relatives a long way off.', 'It costs the most, usually with a subscription, and they need a working device too.'],
      ['Satellite on your own phone', 'An iPhone 14 or later can text the emergency services from outdoors when there is no signal.', 'Apple doesn’t offer satellite texts to friends in the UK. O2 Satellite does, but it is made for places with no O2 signal and can’t ring 999. We don’t know if it would work in a national power cut.']],
      note: 'Whatever you choose, agree set times to switch on, such as 9am and 6pm, and try it together once. The ranges are our rough guide.' },
    steps: (a, L) => [
      { off: 'mobile web', maybe: 'pay go', say: 'Messages stop sending. It may be only your network.', act: [
        { t: 'If a text will still go, send one to everyone', w: 'Say where you are and that you’re following the plan. In a wide power cut, do it early: only about 7% of the UK’s mobile masts have backup power for two hours or more.' },
        { t: 'Try another way', w: 'If your broadband still works, turn on Wi-Fi calling. Or try a landline, or ask someone on a different network.' },
        { t: 'In an emergency, still dial 999', w: 'It connects through any mobile network in range. If you can’t hear or speak on the phone, set up emergencySMS now, so that you can text 999.' },
        { t: 'If 999 won’t connect, go in person', w: L.say('police', 'fire', 'ambulance', 'hospital') || 'Any police, fire or ambulance station or hospital can raise the alarm.' }] },
      { off: 'mobile web', maybe: 'pay go shop', say: 'Plans made by message no longer reach anyone.', act: [
        { t: 'Go to the meeting place', w: 'Pick one now: somewhere easy to find, open to everyone and close to home. Agree a time too, such as “if we can’t reach each other by six, go there”. Write both on your plan.', k: 'paper' },
        { t: 'Use the map you saved', w: 'GPS works without signal, but only with a map already downloaded.' },
        { t: 'Pay with cash', w: 'Some tills and cash machines need a connection.', k: 'cash' }] },
      { off: 'mobile web', maybe: 'pay go shop', dark: 1, say: 'It is quieter than usual. The radio still works.', act: [
        { t: 'Listen at the top of the hour', w: L.radio4 ? `Radio 4 should be around ${L.radio4.f} FM where you are${L.local[0] ? `, and ${L.local[0].n} around ${L.local[0].f}` : ''}.` : 'BBC local radio carries updates.', k: 'radio' },
        { t: 'Check on anyone with a personal alarm', w: 'Pendants and falls alarms often use the phone line or mobile signal.' }] },
      { off: 'mobile web', maybe: 'pay go shop', say: 'You are working from a paper list, which is how everyone did it until recently.', act: [
        { t: 'Agree fixed times', w: 'Tell people when you will next be at home or at the meeting place, then be there.', k: 'paper' },
        { t: 'Visit instead of ringing', w: `${L.say('doctors', 'pharmacy')} If you need a prescription or advice, go in person.` },
        others(a, L)] },
      { off: 'mobile web', maybe: 'pay go shop', say: 'Some services usually come back before others.', act: [
        { t: 'Look for a place with a connection', w: `${L.say('library')} Public Wi-Fi sometimes works when mobiles don’t.` },
        { t: 'Keep your phone charged but quiet', w: 'Searching for signal drains it. Use flight mode and check once an hour.', k: 'bank' }] },
      { say: 'The messages all arrive at once.', act: [
        { t: 'Text before you ring', w: 'Texts get through a busy network more easily.' },
        { t: 'Ask a neighbour of anyone you worry about', w: 'If they live too far away for you to visit, agree that the neighbour will knock, and swap numbers.' },
        { t: 'Save one map and print one list', w: 'That is most of the preparation for next time.', k: 'paper' }] }] },

  { id: 'transport', q: 'What if trains, buses and roads stopped?', short: 'No transport', tease: 'Getting home, and living on foot', cats: ['supermarket', 'pharmacy', 'doctors', 'hospital'], src: ['travel', 'cold'],
    calm: () => 'Snow, floods, strikes and fallen trees close routes every year, usually for a day or two. The question is how much of life you can reach on foot.',
    steps: (a, L) => [
      { off: 'go', maybe: 'road', say: 'You hear about it while you are out.', act: [
        { t: 'Wait before you set off', w: 'If you are stranded on a train or in a car, it is usually safer to stay there until help comes.' },
        { t: 'Tell someone where you are', w: 'Say which way you plan to travel and when to expect you.' },
        { t: 'Know how long the walk home is', w: 'Set your usual distance below.', walk: 1 }] },
      { off: 'go', maybe: 'road shop', say: 'Everyone is trying the same second-best route.', act: [
        { t: 'Use the other way you thought of earlier', w: 'A different line, a bus to the next town, a friend with a sofa. Staying put until morning is fine too.' },
        ...(a.baby || a.people > 2 ? [{ t: 'Have a second person who can collect the children', w: 'Schools and nurseries need their name in advance.' }] : []),
        ...(a.car ? [{ t: 'Never drive through floodwater', w: 'Turn round. It is deeper and faster than it looks.', k: 'car' }] : [])] },
      { off: 'go', maybe: 'road shop', dark: 1, say: L.sun ? `It is dark from about ${L.sun[1]} today.` : 'It is dark early in winter.', act: [
        { t: 'If you are walking, be seen', w: 'Wear something light or reflective, keep to lit roads and carry a torch.', k: 'torch' },
        { t: 'If you are home, stay home', w: 'Nothing you need tonight is worth a bad journey.' }] },
      { off: 'go', maybe: 'road shop', say: `Today runs at walking speed. ${L.reach}`, act: [
        { t: 'See what you can reach', w: L.say('supermarket', 'pharmacy', 'doctors') || 'Nothing is marked nearby on our map, so plan to share a lift.' },
        { t: 'Make one trip do several jobs', w: 'Ask next door what they need before you go.' },
        ...(a.meds ? [{ t: 'Count your medicines', w: 'If you have fewer than three days left, ring the pharmacy now and ask about delivery or a friend collecting.', k: 'meds' }] : [])] },
      { off: 'go', maybe: 'road shop', say: L.island ? `${L.island} depends on ferries and flights, so gaps last longer here than in most places.` : 'Some roads usually open before others. Main roads and bus routes are cleared first.', act: [
        { t: 'Expect gaps on the shelves', w: 'Lorries are held up by the same closures.', k: 'food' },
        { t: 'Move appointments early', w: 'Hospitals would rather rebook than have you risk the trip. If it can’t wait, tell them you are stuck.' }] },
      { say: 'The first trains are running, but not to time.', act: [
        { t: 'Leave it a few hours if you can', w: 'The first services are the fullest.' },
        { t: 'Write down the second route', w: 'You know now which one works.', k: 'paper' }] }] },

  { id: 'shops', q: 'What if the shops ran short?', short: 'Shops short', tease: 'Food, medicine and other basics', cats: ['supermarket', 'convenience', 'pharmacy'], src: ['list', 'cmo'],
    calm: () => 'Gaps on shelves are usually patchy, with some things missing and plenty of others. A few days of food at home means you can let the rush pass. We found no separate official guide to this, so some of these steps are our own.',
    steps: (a, L) => [
      { maybe: 'shop', say: 'There are pictures of empty shelves online. They rarely show the next aisle.', act: [
        { t: 'Look in your own cupboards first', w: `You may already have several days in. ${a.people > 1 ? 'Count meals for all of you.' : 'Count the meals.'}`, k: 'food' },
        { t: 'Don’t join the queue', w: 'Shelves empty fastest when everyone buys a little extra on the same day. If you bought your kit in a quiet week, you’re not part of that.' }] },
      { maybe: 'shop', say: 'The big shops are busy. The small ones often still have stock.', act: [
        { t: 'Know your second and third shop', w: L.say('supermarket', 'convenience') || 'Few shops are marked near you, so your own store cupboard matters more.' },
        { t: 'Buy what is there', w: 'Plan meals around it rather than hunting for one thing.' }] },
      { maybe: 'shop', dark: 1, say: 'Dinner is a bit odd and perfectly fine.', act: [
        { t: 'Use fresh food first', w: 'Keep tins and dried food for later in the week.', k: 'food' }] },
      { maybe: 'shop', say: 'Deliveries carry on, only less often.', act: [
        { t: 'Go early or late', w: 'Ask staff when the delivery comes. They usually know.' },
        ...(a.baby ? [{ t: 'Ask your health visitor or pharmacist about formula', w: 'Any first infant formula will do if yours is out of stock. Don’t water it down.', k: 'baby' }] : []),
        ...(a.meds ? [{ t: 'Talk to your pharmacist about medicines', w: 'They can often find another supplier, or ask your doctor about an alternative.', k: 'meds' }] : [])] },
      { maybe: 'shop', say: 'Your three days of food have done their job, and supply has had time to catch up.', act: [
        { t: 'Share and swap', w: 'Someone has spare rice and needs onions.' },
        { t: 'Ask for help early if money is the problem', w: 'Your council or Citizens Advice can point you to a local food bank or support fund.' }] },
      { say: 'The shelves fill up again.', act: [
        { t: 'Restock slowly', w: 'Add one or two things to each normal shop.', k: 'food' }] }] },

  { id: 'flood', q: 'What if my street flooded?', short: 'Flooding', tease: (a, L) => L.flood?.areas?.length ? `There are flood warning areas close to you` : 'Warnings, what to move and when to leave', cats: ['hall', 'hospital', 'pharmacy'], src: ['flood', 'cmo'],
    calm: (a, L) => L.flood?.areas?.length ? `Flood warnings are issued by area, and there are some close to you, such as “${L.flood.areas[0]}”. That doesn’t mean your home will flood. It means you can be told in advance.` : 'Rivers and the sea usually give warning. Heavy rain in a street may not, so it helps to know what you would lift first.',
    steps: (a, L) => [
      { maybe: 'road go light', say: 'A warning arrives, or the drain outside is bubbling.', act: [
        { t: 'Move people and pets first, then things', w: a.stairs ? 'You’re above the ground floor, so ask whether a neighbour downstairs needs a hand.' : 'Go upstairs or to higher ground. Take medicines, chargers and papers with you.', k: 'docs' },
        { t: 'Turn off gas, electricity and water if it is safe', w: 'Never touch an electrical switch while standing in water.' },
        { t: `Ring Floodline: ${L.n === 'N' ? 'in Northern Ireland it is the Flooding Incident Line, 0300 2000 100' : '0345 988 1188'}`, w: 'If anyone is in danger, ring 999.' }] },
      { off: 'road', maybe: 'go light tap loo', say: 'The water may rise quickly or not reach you at all.', act: [
        { t: 'Stay out of the water', w: 'It hides open manholes and may contain sewage. Don’t drive through it either.' },
        { t: 'If you’re told to leave, go', w: 'Leaving early keeps you and the rescuers safe. The council will say where to go. It picks a rest centre on the day, depending on where the flood is.' },
        { t: 'Take the grab bag', w: 'Medicines, papers, phone, power bank, warm clothes, water.', k: 'docs' }] },
      { off: 'road', maybe: 'go light tap loo heat', dark: 1, say: 'You are somewhere dry: upstairs, at a friend’s or at a rest centre.', act: [
        { t: 'Tell someone where you are', w: 'One message to one person who can pass it on.', k: 'bank' },
        { t: 'Keep warm and dry', w: 'Change out of wet clothes first.', k: 'warm' }] },
      { maybe: 'road go light tap loo heat shop', say: 'The water has dropped. It can rise again.', act: [
        { t: 'Photograph everything before you clean', w: 'Mark how high the water came on the wall. Ring your insurer before throwing things away or starting repairs.', k: 'docs' },
        { t: 'Don’t turn the gas or electricity back on yourself', w: 'Have them checked by a qualified engineer first.' },
        { t: 'Wash your hands often', w: 'Use clean water and soap after touching anything the flood reached.', k: 'wash' }] },
      { maybe: 'light heat loo', say: 'This is the tiring part. People will offer to help, so have a list.', act: [
        { t: 'Throw away food the water touched', w: 'Bin anything in soft packaging.' },
        { t: 'Ask the council for a place to stay', w: 'They help with emergency housing if you can’t live at home.' }] },
      { say: 'You know how high the water came, which is useful.', act: [
        { t: L.n === 'N' ? 'Know where warnings appear' : 'Sign up for warnings', w: L.n === 'N' ? 'Follow Met Office warnings and nidirect’s flooding page.' : 'It is free, and comes by phone, text or email.' },
        { t: 'Move the things you would mind losing', w: 'Put photos and papers on a high shelf for good.' }] }] },

  { id: 'all', q: 'What if everything went off at once?', short: 'Everything off', tease: 'A national power cut, unlikely but planned for', cats: ['police', 'fire', 'hospital', 'hall', 'pharmacy'], night: 1, src: ['cmo', 'power', 'water'],
    calm: (a, L) => `A power cut across the whole of Great Britain is very unlikely. ${L.n === 'N' ? 'Northern Ireland is on a separate grid, shared with the Republic, but the same steps would help here. ' : ''}The UK’s four Chief Medical Officers have published the advice they would read out on the radio, and most of this comes from it.`,
    steps: (a, L) => [
      { off: 'light heat cook web fridge pay go', maybe: 'mobile tap loo shop road', say: 'It is off as far as you can see.', act: [
        { t: 'Go in, stay in, tune in', w: L.radio4 ? `The advice would be read out on Radio 4, around ${L.radio4.f} FM where you are, and Radio 2, around ${L.radio2.f} FM.` : 'The advice would be read out on BBC Radio 2 and Radio 4.', k: 'radio' },
        { t: 'Fill every clean container while the tap still runs', w: 'Cold tap water stays safe to drink as long as it flows normally. Pumps may stop later.', k: 'water' },
        { t: 'Send one message to say you’re safe', w: 'Phone masts may run on batteries for a while, but nobody can promise how long.', k: 'bank' }] },
      { off: 'light heat cook web fridge pay go mobile', maybe: 'tap loo shop road', say: 'The phones go quiet. Your street gets louder as people come outside.', act: [
        { t: 'Make one bowl of soapy water for hands', w: 'Everyone can share it for days without changing it. Keep a second bowl for anyone with an upset stomach.', k: 'bags' },
        { t: 'Listen before you flush', w: 'If the sewage pumps have stopped, the advice would be not to flush at all, and to use a sealed bag in the outside bin.', k: 'bags' },
        { t: 'If you need 999 and can’t get through, go in person', w: L.say('fire', 'police', 'hospital') || 'Any police, fire or ambulance station or hospital.' }] },
      { off: 'light heat cook web fridge pay go mobile', maybe: 'tap loo shop road', dark: 1, say: `You can see far more stars than usual.${L.low !== null ? ` Tonight’s forecast low is ${L.low}°C.` : ''}`, act: [
        { t: 'Sleep in one room', w: hot(L) ? 'Choose the coolest one, and open the windows once it’s cooler outside than in.' : 'Layers, blankets, curtains shut, and a towel along the door.', k: 'warm' },
        chill(a, L),
        { t: 'Use torches, not candles', w: 'Candles start house fires, and calling for help would be harder.', k: 'torch' },
        others(a, L)] },
      { off: 'light heat cook web fridge pay go mobile', maybe: 'tap loo shop road', say: 'It may take several days to bring the whole grid back, area by area.', act: [
        { t: 'Keep drinking', w: `${drink(a)} Squash, fizzy drinks and the juice from tinned fruit count. Alcohol doesn’t.`, k: 'water' },
        { t: 'Eat in order', w: 'Chilled and thawed food first, then bread and fruit, then tins.', k: 'food' },
        { t: 'Write down what you hear', w: 'Broadcasts would repeat, so you can check you got it right.', k: 'paper' }] },
      { off: 'light heat cook web pay go mobile fridge', maybe: 'tap loo shop road', say: 'Your three-day kit has carried you to here. The people who planned for this are working on it.', act: [
        { t: 'Pool what is left', w: 'Two or three households together use less light, heat and food.', k: 'food' },
        { t: 'If drinks run out, make water safer', w: 'Hot-tap water, rain and water-butt water can be used. Skip any with an oily film, and never use a container that held fuel or chemicals. Filter it through clean cloth until it’s clear, then boil it or use purification tablets. The Chief Medical Officers’ page, linked below, has the full steps.' },
        { t: 'Keep to hand-washing and drinking water', w: 'No baths, no laundry. That makes the rest last.', k: 'water' },
        ...(a.meds || a.device ? [{ t: 'Go to a pharmacy or hospital in person if you’re running out', w: L.say('pharmacy', 'hospital'), k: a.device ? 'device' : 'meds' }] : [])] },
      { say: 'It comes back, perhaps more than once.', act: [
        { t: 'Switch on one thing at a time', w: 'Everyone’s kettle at once is hard on a grid that has just woken up.' },
        { t: 'Run the taps before you drink', w: 'Wait for the all-clear on water, too.' },
        { t: 'Thank the neighbour with the radio', w: 'Next time it could be you.', k: 'radio' }] }] },
];

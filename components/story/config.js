/* Story intro config: next year's edition is an edit here, not a rebuild.
   Ported unchanged from story-intro.html (story config section). */
export const CHAPTERS=[ // cam position where each chapter starts, header, sub line
 {at:0,   h:'Every year, a ball rolls through Karol Bagh.', s:'Scroll to dribble'},
 {at:700, h:'Through the crowd, past the sari shops and chaat carts.', s:'16 parish youth teams. One ball.'},
 {at:2250,h:'It begins at St. Augustine’s Forane Syro-Malabar Church.', s:'Hosted by DSYM Karol Bagh'},
 {at:3250,h:'Five editions. Still growing.', s:'1.0 → 5.0'},
 {at:4350,h:'Play with passion. Give with purpose.', s:'What the tournament raises goes to charity.'},
 {at:5550,h:'Next stop: ClayGrounds.', s:'24 January 2027 · Naraina Vihar'},
];
export const END=7000, NIGHT0=5600, NIGHT1=5950;
export const SHOPS=['SAREE PALACE','JUTTI','JESUS SAVES','CHAAT','MOBILE REPAIR','KURTA HOUSE','SWEETS','TAILOR','JESUS SAVES','BANGLES','LASSI','SHOES','BOOKS','SPICES'];
export const FAITH=['JESUS SAVES','PLAY FOR HIS GLORY','RUN TO WIN \u00b7 1 COR 9:24','FAITH \u00b7 FOOTBALL \u00b7 FELLOWSHIP','ALL THINGS THROUGH CHRIST \u00b7 PHIL 4:13','GOD IS GOOD'];
export const PENNANTS=['JESUS SAVES','GOD IS GOOD','PRAY \u00b7 PLAY','AC 5.0'];
export const PHOTOS=['/photos/e1.png','/photos/e2.png','/photos/e3.png','/photos/e4.png','/photos/e5.png']; // one photo per edition poster, 1.0 \u2192 5.0 (already screen-printed in that poster's inks)
export const PAL={
 day:  {paper:'#F2E8D2',sky1:'#F6DDB0',sky2:'#EDA678',far:'#A98FA6',mid:'#3F6A8A',near:'#0B192C',red:'#E31837',gold:'#F5C542',road:'#CDB59A',head:'#0B192C'},
 night:{paper:'#F2E8D2',sky1:'#24406A',sky2:'#132640',far:'#3A5A80',mid:'#1D3654',near:'#071120',red:'#E31837',gold:'#F5C542',road:'#2C6B4F',head:'#F2E8D2'},
};
export const REG={near:[0,0],mid:[1.4,-1],far:[-1,1.3],red:[2,-1.2],gold:[-1.6,-.8],paper:[1,1.2],road:[0,0]};
export const EDITIONS=[ // palette per edition poster on the line (re-inked series)
 ['#F6CD98','#EE9A73','#3E7079','#1E3B3F','#FBE6B4'],
 ['#E8F0F2','#7FB3C8','#2F6E8E','#173247','#E8553D'],
 ['#EEF1F4','#B8C9D9','#4A5D78','#1F2A3C','#F2B134'],
 ['#F3E3C3','#D98E5A','#6E4B6B','#2E2236','#F5C542'],
 ['#F6DDB0','#E31837','#132640','#0B192C','#F5C542'],
];
export const CREST_SRC='/logos/ac-web.png';

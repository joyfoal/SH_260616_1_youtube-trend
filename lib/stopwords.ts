const KO_STOPWORDS = new Set([
  '이','가','은','는','을','를','의','에','에서','와','과','도','로','으로',
  '하다','하는','한','이다','있다','없다','그','이','저','것','수','등','및',
  '또','더','잠깐','정말','너무','매우','아주','진짜','거의','바로','제가',
  '저는','나는','내가','우리','그게','이게','저게','그건','이건','저건',
  '때문','위해','통해','대한','관한','관련','있는','없는','같은','다른',
  '이런','저런','그런','어떤','모든','여러','다양한','새로운','이번','지난',
  '오늘','내일','어제','올해','최근','지금','현재','앞으로','드디어','결국',
  '사실','실제','그리고','하지만','그러나','만약','때문에','그래서','따라서',
  '중','후','전','내','뒤','위','아래','안','밖','간','에도','까지','부터',
  '보다','처럼','만큼','대로','마다','씩','조차','마저','밖에','뿐','이나',
  '이라도','이라','이면','이면서','이고','임','인','할','된','됩','되는',
  '대해','해서','하고','하며','하여','않는','않고','않아','못하는','못하고',
  '없이','있게','좋은','나쁜','큰','작은','많은','적은','높은','낮은',
  '첫','번째','두','세','네','다섯','여섯','일곱','여덟','아홉','열',
])

const EN_STOPWORDS = new Set([
  'a','an','the','and','or','but','in','on','at','to','for','of','with',
  'by','from','up','about','into','through','during','before','after',
  'above','below','between','out','off','over','under','again','further',
  'then','once','here','there','when','where','why','how','all','both',
  'each','few','more','most','other','some','such','no','nor','not','only',
  'own','same','so','than','too','very','s','t','can','will','just','don',
  'should','now','i','me','my','myself','we','our','you','your','he','him',
  'his','she','her','it','its','they','them','their','what','which','who',
  'this','that','these','those','am','is','are','was','were','be','been',
  'being','have','has','had','do','does','did','would','could','may','might',
])

export function isStopword(word: string): boolean {
  const w = word.toLowerCase().trim()
  return KO_STOPWORDS.has(w) || EN_STOPWORDS.has(w) || w.length < 2
}

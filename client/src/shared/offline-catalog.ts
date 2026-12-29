// What tinyasr can hear offline: every language, the model pack it lives in, and the size and SHA-256 of each download.
// Generated from the pack headers of TelegramMessenger/TinyASR on Hugging Face at the pinned revision below (docs/OFFLINE.md).

export const MODEL_BASE_URL = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239/models/'

export interface ModelFile {
  /** name on Hugging Face (gzipped) */
  remote: string
  /** name on disk (unpacked) */
  local: string
  /** download size */
  bytes: number
  /** of the gzipped download */
  sha256: string
}

/** Needed by every language: voice detection, language detection, paragraph breaks. */
export const SUPPORT_FILES: readonly ModelFile[] = [
  { remote: 'silero_vad.onnx.gz', local: 'silero_vad.onnx', bytes: 1936861, sha256: '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13' },
  { remote: 'tinylid.bin.gz', local: 'tinylid.bin', bytes: 3877996, sha256: '40237963d6012b31ac8a62a3efe887f0a1a1a07ed6dd99bf0b3e48b739029876' },
  { remote: 'tinypar.tpar.gz', local: 'tinypar.tpar', bytes: 714826, sha256: 'cc84c450dd4e4fd84932e09f1e4154cced22ce2026a2e949d26ceeca072a4d50' }
]

/** Pack id → model file. One pack covers a few related languages. */
export const PACKS: Readonly<Record<string, ModelFile>> = {
  'am': { remote: 'am.tzf.gz', local: 'am.tzf', bytes: 36730123, sha256: '51a75b6df8bdc1b1d220015c5a9849499dfe63b8e1c59b7e9d4fa5777f6bb827' },
  'ar': { remote: 'ar.tzf.gz', local: 'ar.tzf', bytes: 31288180, sha256: 'ab77dcb6a17fd2b4b0d0ecf1534f6b1147ab28dbabcd6e5a4c4340bdd5eeb4e3' },
  'be': { remote: 'be.tzf.gz', local: 'be.tzf', bytes: 36771925, sha256: '550c75a2e67f7d9a8f9a294a30d174ea3d4e6823035ce7905581f034c406f744' },
  'bg-sr-hr-bs-sl-mk': { remote: 'bg-sr-hr-bs-sl-mk.tzf.gz', local: 'bg-sr-hr-bs-sl-mk.tzf', bytes: 36792910, sha256: '5a0818f88129b4ca15a6e5684901329a056661d9b8b8025d69ac8bb242d9d189' },
  'bn': { remote: 'bn.tzf.gz', local: 'bn.tzf', bytes: 35834382, sha256: 'acf676cdf33b97072f83224a5af7af105f1a4d86d7e448b6a4afc5d387cba791' },
  'el': { remote: 'el.tzf.gz', local: 'el.tzf', bytes: 35845004, sha256: 'd3f8672c1908d2bcc34c92ee33b32ea89deea0c0e94559b923d5b4a7f3cc2361' },
  'en-es-it-pt': { remote: 'en-es-it-pt.tzf.gz', local: 'en-es-it-pt.tzf', bytes: 32201841, sha256: '7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20' },
  'en-km': { remote: 'en-km.tzf.gz', local: 'en-km.tzf', bytes: 30127841, sha256: '3c967ecf85208ef859f8610084df306b844f01a82f072aeda1413f960774d590' },
  'en-ru-uk': { remote: 'en-ru-uk.tzf.gz', local: 'en-ru-uk.tzf', bytes: 33400935, sha256: '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53' },
  'fa': { remote: 'fa.tzf.gz', local: 'fa.tzf', bytes: 35815690, sha256: '88dce8f9af55e337f325834222808017fe5764a35e5a8ac52375b4779808e71f' },
  'fr-de': { remote: 'fr-de.tzf.gz', local: 'fr-de.tzf', bytes: 32274593, sha256: 'bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226' },
  'gu-bn-pa-si-or-as': { remote: 'gu-bn-pa-si-or-as.tzf.gz', local: 'gu-bn-pa-si-or-as.tzf', bytes: 38290793, sha256: '5199fb8981ed019731d7baa1b078043607814b9c10ee76f0ef741a4583d9c83d' },
  'he': { remote: 'he.tzf.gz', local: 'he.tzf', bytes: 37799563, sha256: 'dcda824d137c690816796803af6dfccaab82beb3a1d9387e446803b12aa2d365' },
  'hi-mr-ur': { remote: 'hi-mr-ur.tzf.gz', local: 'hi-mr-ur.tzf', bytes: 31845582, sha256: 'e3e961db0dfb0fc7508b70015280a1e7aae97d5a458840ca08b7d475e59a94ed' },
  'hu-fi-et': { remote: 'hu-fi-et.tzf.gz', local: 'hu-fi-et.tzf', bytes: 37774766, sha256: '1a9748a89206e1dd0d34111d36e9c26e6ce81118da9258287601adcaaebca353' },
  'id-ms': { remote: 'id-ms.tzf.gz', local: 'id-ms.tzf', bytes: 31307736, sha256: '5f4dc3a9a59b4ffbac3dfcef3cbd487c1859cb3967f38c1400e7a85230ae7eac' },
  'ja': { remote: 'ja.tzf.gz', local: 'ja.tzf', bytes: 38764152, sha256: 'a45ae9ceefd835f445129186d305162ee40a2c7603b2c8bd762e4a51cbb303d7' },
  'ka-hy': { remote: 'ka-hy.tzf.gz', local: 'ka-hy.tzf', bytes: 36813389, sha256: '28977ea8f4dae34968e1bc8f717dc8c34773fdbad97e5991c4fa369e22e5d73b' },
  'kk-ky': { remote: 'kk-ky.tzf.gz', local: 'kk-ky.tzf', bytes: 37766858, sha256: '9af0bc3bb49824d7c5e02a9f81118b19d5d8984af75479a8ab18e8e0ccc7bd12' },
  'ko': { remote: 'ko.tzf.gz', local: 'ko.tzf', bytes: 37771646, sha256: '90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0' },
  'ku': { remote: 'ku.tzf.gz', local: 'ku.tzf', bytes: 36787158, sha256: '142e1985f19571e75761fecd7d40d27d67f6c21090e4245cdebbb28205b08ae8' },
  'lt-lv': { remote: 'lt-lv.tzf.gz', local: 'lt-lv.tzf', bytes: 36807639, sha256: '908d833e27a77289c20ff114b9567e45836d33eb7b79af037df649906b7d6991' },
  'mn': { remote: 'mn.tzf.gz', local: 'mn.tzf', bytes: 36715471, sha256: '4ad0c074a4996f2e7de27a96504b5967fb53dc218b1c701c7c7b34d87f50f295' },
  'my': { remote: 'my.tzf.gz', local: 'my.tzf', bytes: 35838550, sha256: 'd0deec7b8c745e5f66424c3b98e745d300b0c5f881372a040216dfcbdffda7ce' },
  'nl-sv-no-da-is-af': { remote: 'nl-sv-no-da-is-af.tzf.gz', local: 'nl-sv-no-da-is-af.tzf', bytes: 38278216, sha256: 'f3953e13b986071c11fc333ae6d9ca973fc0a67e9364fb5203e4ac7082e8d234' },
  'pl-cs-sk': { remote: 'pl-cs-sk.tzf.gz', local: 'pl-cs-sk.tzf', bytes: 31813763, sha256: '66ecf9a7b787e9dc77e8b1eb56357e38f309101ea8c531825b34961f8da891fd' },
  'ro-sq': { remote: 'ro-sq.tzf.gz', local: 'ro-sq.tzf', bytes: 36809390, sha256: '3ded1e7a2330cf38ebabbf1521d90f91ab6f3c32fbf01be009910fc190546d91' },
  'ta-te-kn-ml': { remote: 'ta-te-kn-ml.tzf.gz', local: 'ta-te-kn-ml.tzf', bytes: 38749394, sha256: '650a602c38c3472f0edc7aed79419fa059dc1b8887dc2e49e2333503add04853' },
  'tg': { remote: 'tg.tzf.gz', local: 'tg.tzf', bytes: 36742394, sha256: '362f72d70df36b7c7dfeb78b440165d2c3035468dcb39eed0997aa371ebe2f69' },
  'th-lo': { remote: 'th-lo.tzf.gz', local: 'th-lo.tzf', bytes: 36804870, sha256: '0293cfe94a3a344c308365e348570427d6436f7bcc737da961d69eedc4c2b7d8' },
  'tk': { remote: 'tk.tzf.gz', local: 'tk.tzf', bytes: 36778359, sha256: '17c8a03f92f6a80f3d20536fea81b685b8fe801f7b2226c767cf0f27fb27c967' },
  'tr-az': { remote: 'tr-az.tzf.gz', local: 'tr-az.tzf', bytes: 31313496, sha256: '8c24de3262e4615cb0734a32be7ebf9e48eaddf60d9a9bfd4f95d16bb0691a78' },
  'tt-ba': { remote: 'tt-ba.tzf.gz', local: 'tt-ba.tzf', bytes: 37754681, sha256: '3417ec872ce7cd9fff0935534a01d788d05b66d5c3e1b6c84f2b46d020442052' },
  'uz': { remote: 'uz.tzf.gz', local: 'uz.tzf', bytes: 34192838, sha256: '28593eb4d94907077162a508c3953913e25ee1ae7e1c49888812e86e4a955546' },
  'vi': { remote: 'vi.tzf.gz', local: 'vi.tzf', bytes: 36794068, sha256: '57435cb0ccc03aabd571b15fe550dcb5474f7abc75d4e7f541aaa7d5cf6d25fe' },
  'yue': { remote: 'yue.tzf.gz', local: 'yue.tzf', bytes: 39728127, sha256: '8e7cce5aed5c546930259bb7f0eb5073b72194c2a403775b5b30e00c32fec29e' },
  'zh': { remote: 'zh.tzf.gz', local: 'zh.tzf', bytes: 37248428, sha256: '533cd1ccf30fc6f4e0308dfa81f80f0323bacc51a927c1850a24e7a8e176bb59' }
}

export interface CatalogLanguage {
  /** the code the model itself uses */
  code: string
  name: string
  pack: string
}

/** The common ones first, the rest by name. */
export const OFFLINE_LANGUAGES: readonly CatalogLanguage[] = [
  { code: 'en', name: 'English', pack: 'en-es-it-pt' },
  { code: 'hi', name: 'Hindi', pack: 'hi-mr-ur' },
  { code: 'es', name: 'Spanish', pack: 'en-es-it-pt' },
  { code: 'fr', name: 'French', pack: 'fr-de' },
  { code: 'de', name: 'German', pack: 'fr-de' },
  { code: 'pt', name: 'Portuguese', pack: 'en-es-it-pt' },
  { code: 'it', name: 'Italian', pack: 'en-es-it-pt' },
  { code: 'af', name: 'Afrikaans', pack: 'nl-sv-no-da-is-af' },
  { code: 'sq', name: 'Albanian', pack: 'ro-sq' },
  { code: 'am', name: 'Amharic', pack: 'am' },
  { code: 'ar', name: 'Arabic', pack: 'ar' },
  { code: 'hy', name: 'Armenian', pack: 'ka-hy' },
  { code: 'as', name: 'Assamese', pack: 'gu-bn-pa-si-or-as' },
  { code: 'az', name: 'Azerbaijani', pack: 'tr-az' },
  { code: 'ba', name: 'Bashkir', pack: 'tt-ba' },
  { code: 'be', name: 'Belarusian', pack: 'be' },
  { code: 'bn', name: 'Bengali', pack: 'bn' },
  { code: 'bs', name: 'Bosnian', pack: 'bg-sr-hr-bs-sl-mk' },
  { code: 'bg', name: 'Bulgarian', pack: 'bg-sr-hr-bs-sl-mk' },
  { code: 'my', name: 'Burmese', pack: 'my' },
  { code: 'yue', name: 'Cantonese', pack: 'yue' },
  { code: 'zh-Hans', name: 'Chinese (Simplified)', pack: 'zh' },
  { code: 'zh-Hant', name: 'Chinese (Traditional)', pack: 'zh' },
  { code: 'hr', name: 'Croatian', pack: 'bg-sr-hr-bs-sl-mk' },
  { code: 'cs', name: 'Czech', pack: 'pl-cs-sk' },
  { code: 'da', name: 'Danish', pack: 'nl-sv-no-da-is-af' },
  { code: 'nl', name: 'Dutch', pack: 'nl-sv-no-da-is-af' },
  { code: 'et', name: 'Estonian', pack: 'hu-fi-et' },
  { code: 'fi', name: 'Finnish', pack: 'hu-fi-et' },
  { code: 'ka', name: 'Georgian', pack: 'ka-hy' },
  { code: 'el', name: 'Greek', pack: 'el' },
  { code: 'gu', name: 'Gujarati', pack: 'gu-bn-pa-si-or-as' },
  { code: 'he', name: 'Hebrew', pack: 'he' },
  { code: 'hu', name: 'Hungarian', pack: 'hu-fi-et' },
  { code: 'is', name: 'Icelandic', pack: 'nl-sv-no-da-is-af' },
  { code: 'id', name: 'Indonesian', pack: 'id-ms' },
  { code: 'ja', name: 'Japanese', pack: 'ja' },
  { code: 'kn', name: 'Kannada', pack: 'ta-te-kn-ml' },
  { code: 'kk', name: 'Kazakh', pack: 'kk-ky' },
  { code: 'km', name: 'Khmer', pack: 'en-km' },
  { code: 'ko', name: 'Korean', pack: 'ko' },
  { code: 'ku-Kurmanji', name: 'Kurdish (Kurmanji)', pack: 'ku' },
  { code: 'ku-Sorani', name: 'Kurdish (Sorani)', pack: 'ku' },
  { code: 'ky', name: 'Kyrgyz', pack: 'kk-ky' },
  { code: 'lo', name: 'Lao', pack: 'th-lo' },
  { code: 'lv', name: 'Latvian', pack: 'lt-lv' },
  { code: 'lt', name: 'Lithuanian', pack: 'lt-lv' },
  { code: 'mk', name: 'Macedonian', pack: 'bg-sr-hr-bs-sl-mk' },
  { code: 'ms', name: 'Malay', pack: 'id-ms' },
  { code: 'ml', name: 'Malayalam', pack: 'ta-te-kn-ml' },
  { code: 'mr', name: 'Marathi', pack: 'hi-mr-ur' },
  { code: 'mn', name: 'Mongolian', pack: 'mn' },
  { code: 'no-Bokmål', name: 'Norwegian (Bokmål)', pack: 'nl-sv-no-da-is-af' },
  { code: 'no-Nynorsk', name: 'Norwegian (Nynorsk)', pack: 'nl-sv-no-da-is-af' },
  { code: 'or', name: 'Odia', pack: 'gu-bn-pa-si-or-as' },
  { code: 'fa', name: 'Persian', pack: 'fa' },
  { code: 'pl', name: 'Polish', pack: 'pl-cs-sk' },
  { code: 'pa', name: 'Punjabi', pack: 'gu-bn-pa-si-or-as' },
  { code: 'ro', name: 'Romanian', pack: 'ro-sq' },
  { code: 'ru', name: 'Russian', pack: 'en-ru-uk' },
  { code: 'sr', name: 'Serbian (Cyrillic)', pack: 'bg-sr-hr-bs-sl-mk' },
  { code: 'sr_latn', name: 'Serbian (Latin)', pack: 'bg-sr-hr-bs-sl-mk' },
  { code: 'si', name: 'Sinhala', pack: 'gu-bn-pa-si-or-as' },
  { code: 'sk', name: 'Slovak', pack: 'pl-cs-sk' },
  { code: 'sl', name: 'Slovenian', pack: 'bg-sr-hr-bs-sl-mk' },
  { code: 'sv', name: 'Swedish', pack: 'nl-sv-no-da-is-af' },
  { code: 'tg', name: 'Tajik', pack: 'tg' },
  { code: 'ta', name: 'Tamil', pack: 'ta-te-kn-ml' },
  { code: 'tt', name: 'Tatar', pack: 'tt-ba' },
  { code: 'te', name: 'Telugu', pack: 'ta-te-kn-ml' },
  { code: 'th', name: 'Thai', pack: 'th-lo' },
  { code: 'tr', name: 'Turkish', pack: 'tr-az' },
  { code: 'tk', name: 'Turkmen', pack: 'tk' },
  { code: 'uk', name: 'Ukrainian', pack: 'en-ru-uk' },
  { code: 'ur', name: 'Urdu', pack: 'hi-mr-ur' },
  { code: 'uz-Cyrl', name: 'Uzbek (Cyrillic)', pack: 'uz' },
  { code: 'uz-Latn', name: 'Uzbek (Latin)', pack: 'uz' },
  { code: 'vi', name: 'Vietnamese', pack: 'vi' }
]

/** Shipped inside the installers, so English works offline from the first launch. */
export const BUILT_IN_PACK = 'en-es-it-pt'

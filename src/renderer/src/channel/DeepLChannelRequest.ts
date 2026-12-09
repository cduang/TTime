import HttpMethodType from '../enums/HttpMethodTypeClassEnum'
import request from '../utils/requestNotHandle'
import R from '../../../common/class/R'
import AgentTranslateCallbackVo from '../../../common/class/AgentTranslateCallbackVo'
import TranslateServiceEnum from '../../../common/enums/TranslateServiceEnum'
import { commonError } from '../utils/RequestUtil'
import { isNotNull } from '../../../common/utils/validate'

/**
 * DeepL 内置源使用的是官方 Chrome 插件 / iOS App 的 oneshot 免费接口。
 * 旧的 www2.deepl.com/jsonrpc (LMT_handle_texts) 已被 DeepL 下线，
 * 目前会返回一段 "You're using an older version of DeepL" 的假译文。
 *
 * DeepL 会校验客户端信息，版本过旧会返回 403 OutdatedClient。
 * 升级时请同步更新下面三个常量（App Store 版本号 / IPA build / iOS 版本）。
 */
const DEEPL_IOS_APP_VERSION = '26.52'
const DEEPL_IOS_APP_BUILD = '5443737'
const DEEPL_IOS_OS_VERSION = '26.0'
// 匿名请求限制：text 数组总长度（UTF-16 码元）不得超过 1500
const DEEPL_ONESHOT_MAX_LENGTH = 1500

/**
 * oneshot 接口的语言码与项目内语言码的映射。
 * EN / PT / ZH 在目标语言里必须带地区后缀，否则接口会原样回显原文。
 */
const DEEPL_TARGET_LANG_MAP: Record<string, string> = {
  AR: 'ar',
  BG: 'bg',
  CS: 'cs',
  DA: 'da',
  DE: 'de',
  'DE-CH': 'de-CH',
  EL: 'el',
  EN: 'en-US',
  'EN-GB': 'en-GB',
  'EN-US': 'en-US',
  ES: 'es',
  'ES-419': 'es-419',
  ET: 'et',
  FI: 'fi',
  FR: 'fr',
  'FR-CA': 'fr-CA',
  HE: 'he',
  HU: 'hu',
  ID: 'id',
  IT: 'it',
  JA: 'ja',
  KO: 'ko',
  LT: 'lt',
  LV: 'lv',
  NB: 'nb',
  NL: 'nl',
  PL: 'pl',
  PT: 'pt-BR',
  'PT-BR': 'pt-BR',
  'PT-PT': 'pt-PT',
  RO: 'ro',
  RU: 'ru',
  SK: 'sk',
  SL: 'sl',
  SV: 'sv',
  TR: 'tr',
  UK: 'uk',
  VI: 'vi',
  ZH: 'zh-Hans',
  'ZH-HANS': 'zh-Hans',
  'ZH-HANT': 'zh-Hant'
}

/**
 * 源语言只需要通用语言码，中文传 zh-Hans/zh-Hant 会被静默忽略。
 */
const DEEPL_SOURCE_LANG_MAP: Record<string, string> = {
  ...DEEPL_TARGET_LANG_MAP,
  EN: 'en',
  PT: 'pt',
  ZH: 'zh',
  'ZH-HANS': 'zh',
  'ZH-HANT': 'zh'
}

/**
 * 生成 iOS 客户端使用的 UUID，作为实例 / 会话标识。
 */
const deeplUuid = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

const DEEPL_INSTANCE_ID = deeplUuid()
const DEEPL_SESSION_ID = deeplUuid()

class DeepLChannelRequest {
  /**
   * DeepL翻译
   *
   * @param info 翻译信息
   */
  static apiTranslateByDeepL = (info): void => {
    const data = {
      text: info.translateContent.split('\n'),
      target_lang: info.languageResultType
    }
    const languageType = info.languageType
    if (isNotNull(languageType) && languageType !== 'auto') {
      data['source_lang'] = languageType
    }
    const requestInfo = {
      baseURL: 'https://api-free.deepl.com/v2/translate',
      method: HttpMethodType.POST,
      headers: {
        Authorization: 'DeepL-Auth-Key ' + info.appKey
      },
      data
    }
    request(requestInfo).then(
      (data) => {
        window.api['agentApiTranslateCallback'](R.okD(new AgentTranslateCallbackVo(info, data)))
      },
      (err) => {
        window.api['agentApiTranslateCallback'](
          R.errorD(
            new AgentTranslateCallbackVo(info, commonError(TranslateServiceEnum.DEEP_L, err))
          )
        )
      }
    )
  }

  /**
   * DeepL翻译
   *
   * @param info 翻译信息
   */
  static apiTranslateByDeepLBuiltIn = (info): void => {
    const content = info.translateContent
    // 匿名 oneshot 请求限制 1500 个 UTF-16 码元，JS 的 String.length 正好是这个单位
    if (content.length > DEEPL_ONESHOT_MAX_LENGTH) {
      window.api['agentApiTranslateCallback'](
        R.errorD(
          new AgentTranslateCallbackVo(
            info,
            `DeepL 免费接口单次最多翻译 ${DEEPL_ONESHOT_MAX_LENGTH} 个字符，请分段后重试`
          )
        )
      )
      return
    }

    const targetLang = DEEPL_TARGET_LANG_MAP[String(info.languageResultType || '').toUpperCase()]
    if (!targetLang) {
      window.api['agentApiTranslateCallback'](
        R.errorD(new AgentTranslateCallbackVo(info, 'DeepL 不支持该目标语言'))
      )
      return
    }

    const data: Record<string, unknown> = {
      text: [content],
      target_lang: targetLang,
      usage_type: 'translate',
      app_information: {
        os: 'iOS',
        os_version: DEEPL_IOS_OS_VERSION,
        app_version: DEEPL_IOS_APP_VERSION,
        app_build: DEEPL_IOS_APP_BUILD,
        instance_id: DEEPL_INSTANCE_ID
      }
    }
    const sourceLang = DEEPL_SOURCE_LANG_MAP[String(info.languageType || '').toUpperCase()]
    if (sourceLang) {
      data['source_lang'] = sourceLang
    }

    request({
      baseURL: 'https://oneshot-free.www.deepl.com',
      url: '/v1/translate',
      method: HttpMethodType.POST,
      headers: {
        'Content-Type': 'application/json',
        // DeepL 匿名客户端使用字面量 None，不能省略该请求头
        Authorization: 'None',
        Accept: '*/*',
        'Accept-Language': 'en-US,en;q=0.9',
        // User-Agent 属于浏览器禁止脚本改写的头部，客户端版本信息通过 app_information 传递
        'x-app-os-version': DEEPL_IOS_OS_VERSION,
        'x-app-instance-id': DEEPL_INSTANCE_ID,
        'x-app-session-id': DEEPL_SESSION_ID
      },
      data
    })
      .then((res) => {
        window.api['agentApiTranslateCallback'](R.okD(new AgentTranslateCallbackVo(info, res)))
      })
      .catch((error) => {
        window.api['agentApiTranslateCallback'](
          R.errorD(
            new AgentTranslateCallbackVo(
              info,
              commonError(TranslateServiceEnum.DEEP_L_BUILT_IN, error)
            )
          )
        )
      })
  }
}

export { DeepLChannelRequest }

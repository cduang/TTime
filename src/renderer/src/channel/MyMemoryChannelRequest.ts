import HttpMethodType from '../enums/HttpMethodTypeClassEnum'
import request from '../utils/requestNotHandle'
import R from '../../../common/class/R'
import AgentTranslateCallbackVo from '../../../common/class/AgentTranslateCallbackVo'
import TranslateServiceEnum from '../../../common/enums/TranslateServiceEnum'
import { commonError } from '../utils/RequestUtil'

/**
 * MyMemory 免费公共翻译接口（无需密钥）。
 * 匿名调用有每小时 / 每日字符额度限制，超限时接口会返回 quotaFinished。
 */
class MyMemoryChannelRequest {
  static apiTranslate = (info): void => {
    const content = info.translateContent
    if (content.length > 500) {
      window.api['agentApiTranslateCallback'](
        R.errorD(
          new AgentTranslateCallbackVo(
            info,
            'MyMemory 免费接口单次最多翻译 500 个字符，请分段后重试'
          )
        )
      )
      return
    }

    const source = !info.languageType || info.languageType === 'auto' ? 'autodetect' : info.languageType
    request({
      baseURL: 'https://api.mymemory.translated.net',
      url: '/get',
      method: HttpMethodType.GET,
      params: {
        q: content,
        langpair: `${source}|${info.languageResultType}`
      }
    }).then(
      (res) => {
        window.api['agentApiTranslateCallback'](R.okD(new AgentTranslateCallbackVo(info, res)))
      },
      (err) => {
        window.api['agentApiTranslateCallback'](
          R.errorD(
            new AgentTranslateCallbackVo(
              info,
              commonError(TranslateServiceEnum.MY_MEMORY, err)
            )
          )
        )
      }
    )
  }
}

export { MyMemoryChannelRequest }

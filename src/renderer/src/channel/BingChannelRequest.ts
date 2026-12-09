import HttpMethodType from '../enums/HttpMethodTypeClassEnum'
import request from '../utils/requestNotHandle'
import R from '../../../common/class/R'
import AgentTranslateCallbackVo from '../../../common/class/AgentTranslateCallbackVo'
import TranslateServiceEnum from '../../../common/enums/TranslateServiceEnum'
import { commonError } from '../utils/RequestUtil'
import { AxiosPromise } from 'axios'

class BingChannelRequest {
  /**
   * 翻译
   *
   * 微软已于 2026-07 下线 edge.microsoft.com/translate/auth 令牌端点，
   * 改用 Edge 翻译前端当前使用的 translatetext 接口（无需鉴权）。
   * 响应结构与旧的 api-edge 接口一致，后台解析逻辑无需改动。
   *
   * @param info 翻译信息
   */
  static apiTranslateByBingRequest = (info): Promise<AxiosPromise> => {
    return request({
      baseURL: 'https://edge.microsoft.com',
      url: '/translate/translatetext',
      method: HttpMethodType.POST,
      params: {
        from: info.languageType === 'auto' ? '' : info.languageType,
        to: info.languageResultType
      },
      data: [info.translateContent]
    })
  }

  /**
   * Bing翻译
   *
   * @param info 翻译信息
   */
  static apiTranslateByBing = (info): void => {
    BingChannelRequest.apiTranslateByBingRequest(info).then(
      (data) => {
        window.api['agentApiTranslateCallback'](R.okD(new AgentTranslateCallbackVo(info, data)))
      },
      (err) => {
        window.api['agentApiTranslateCallback'](
          R.errorD(new AgentTranslateCallbackVo(info, commonError(TranslateServiceEnum.BING, err)))
        )
      }
    )
  }

  /**
   * 字典翻译
   *
   * @param info 翻译信息
   */
  static apiTranslateByBingDict = (info): void => {
    // 这里调用bing的翻译接口进行查询结果 因为bing字典有些词或句子查不出
    // 这里作补充作用
    BingChannelRequest.apiTranslateByBingRequest(info)
      .then((bingRes) => {
        window.api.logInfoEvent('[Bing翻译事件] - 响应报文：', JSON.stringify(bingRes))
        window.api['agentApiTranslateCallback'](
          R.okD(
            new AgentTranslateCallbackVo(info, {
              text: bingRes[0]['translations'][0]['text'],
              ...info.dictResponse
            })
          )
        )
      })
      .catch((err) => {
        window.api.logInfoEvent('[Bing翻译事件] - 异常：', err)
        window.api['agentApiTranslateCallback'](
          R.errorD(new AgentTranslateCallbackVo(info, commonError('Bing翻译事件', err)))
        )
      })
  }
}

export { BingChannelRequest }

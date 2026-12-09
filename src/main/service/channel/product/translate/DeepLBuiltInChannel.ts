import ITranslateAgentInterface from './ITranslateAgentInterface'
import log from '../../../../utils/log'
import GlobalWin from '../../../GlobalWin'
import R from '../../../../../common/class/R'
import TranslateVo from '../../../../../common/class/TranslateVo'
import TranslateChannelFactory from '../../factory/TranslateChannelFactory'
import TranslateAgent from './TranslateAgent'

class DeepLBuiltInChannel extends TranslateAgent implements ITranslateAgentInterface {
  /**
   * 翻译
   *
   * @param res 信息
   */
  apiTranslateCallback(res: R): void {
    const dataObj = res.data
    const data = dataObj['response']
    const info = dataObj['request']
    if (res.code === R.ERROR) {
      GlobalWin.mainWinSend(
        TranslateChannelFactory.callbackName(info.type),
        R.okIT(info, this.getMsgByErrorMsg(data))
      )
      return
    }
    log.info('[DeepL(内置)翻译事件] - 响应报文 : ', JSON.stringify(data))
    // oneshot 接口返回 { translations: [{ text, detected_source_language }] }
    const text = data?.translations?.[0]?.text
    // 旧 jsonrpc 接口会返回一段多语言 "请更新客户端" 提示；语言码不支持时接口会原样回显原文。
    // 两种情况都不能当作正常译文展示。
    if (
      !text ||
      /older version of DeepL/i.test(text) ||
      (!info.isTranslateCheckType && text === info.translateContent)
    ) {
      GlobalWin.mainWinSend(
        TranslateChannelFactory.callbackName(info.type),
        R.okIT(info, this.getMsgByErrorMsg('DeepL 未返回有效译文，请稍后重试'))
      )
      return
    }
    const vo = new TranslateVo([text])
    // oneshot 接口不再返回备选译文
    vo.dictBuild(info, '', '', '', '', [], [])
    GlobalWin.mainWinSend(TranslateChannelFactory.callbackName(info.type), R.okD(vo))
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function,@typescript-eslint/no-unused-vars
  apiTranslateCheckCallback(_res): void {}

  /**
   * 按错误代码获取消息
   *
   * @param errorMsg 错误信息
   */
  getMsgByErrorMsg(errorMsg): string {
    const msg = String(errorMsg || '')
    if (/too many requests|429/i.test(msg)) {
      return '查询频率受限，请稍后再试'
    }
    if (/outdated client|403/i.test(msg)) {
      return 'DeepL 客户端版本已过期，请更新 TTime 后重试'
    }
    if (/1500|too long/i.test(msg)) {
      return '文本过长，DeepL 免费接口单次最多 1500 字符，请分段后重试'
    }
    return msg
  }
}

export default DeepLBuiltInChannel

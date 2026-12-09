import ITranslateAgentInterface from './ITranslateAgentInterface'
import log from '../../../../utils/log'
import GlobalWin from '../../../GlobalWin'
import R from '../../../../../common/class/R'
import TranslateVo from '../../../../../common/class/TranslateVo'
import TranslateChannelFactory from '../../factory/TranslateChannelFactory'
import TranslateAgent from './TranslateAgent'

class MyMemoryChannel extends TranslateAgent implements ITranslateAgentInterface {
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
      GlobalWin.mainWinSend(TranslateChannelFactory.callbackName(info.type), R.okIT(info, data))
      return
    }
    log.info('[MyMemory翻译(内置)事件] - 响应报文 : ', JSON.stringify(data))
    if (data?.responseStatus !== 200) {
      GlobalWin.mainWinSend(
        TranslateChannelFactory.callbackName(info.type),
        R.okIT(info, data?.responseDetails || 'MyMemory 翻译失败')
      )
      return
    }
    if (data?.quotaFinished) {
      GlobalWin.mainWinSend(
        TranslateChannelFactory.callbackName(info.type),
        R.okIT(info, 'MyMemory 免费额度已用完，请稍后再试')
      )
      return
    }
    const text = data?.responseData?.translatedText
    if (!text) {
      GlobalWin.mainWinSend(
        TranslateChannelFactory.callbackName(info.type),
        R.okIT(info, 'MyMemory 未返回有效译文')
      )
      return
    }
    const vo = new TranslateVo([text])
    vo.dictBuild(info, '', '', '', '', [], [])
    GlobalWin.mainWinSend(TranslateChannelFactory.callbackName(info.type), R.okD(vo))
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function,@typescript-eslint/no-unused-vars
  apiTranslateCheckCallback(_res): void {}
}

export default MyMemoryChannel

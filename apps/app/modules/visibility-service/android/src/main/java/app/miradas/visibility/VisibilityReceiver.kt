package app.miradas.visibility

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * The button of the notification and the end of the time. The app's own code, alive while its service is, does the rest:
 * it stops the service and tells the server.
 */
class VisibilityReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      HIDE -> listener?.invoke("onHide")
      TIME -> listener?.invoke("onTime")
    }
  }

  companion object {
    const val HIDE = "app.miradas.visibility.HIDE"
    const val TIME = "app.miradas.visibility.TIME"

    @Volatile
    var listener: ((String) -> Unit)? = null
  }
}

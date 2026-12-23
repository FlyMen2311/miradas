package app.miradas.visibility

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Handler
import android.os.Looper
import expo.modules.interfaces.taskManager.TaskManagerInterface
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What expo-location does not offer for its own service: a button, an end, and another interval with the app closed. */
class VisibilityServiceModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val notifications
    get() = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private val alarms
    get() = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  private val later = Handler(Looper.getMainLooper())
  private val time = Runnable { VisibilityReceiver.listener?.invoke("onTime") }

  override fun definition() = ModuleDefinition {
    Name("VisibilityService")

    Events("onHide", "onTime")

    OnCreate {
      VisibilityReceiver.listener = { event -> sendEvent(event) }
    }

    OnDestroy {
      VisibilityReceiver.listener = null
    }

    Function("addButton") { task: String, label: String ->
      addButton(task, label, BUTTON_TRIES)
    }

    // The alarm wakes a sleeping phone, but the system may delay it: exact ones need a permission. Awake, the timer is
    // on time. Each position checks it as well.
    Function("endAt") { millis: Double ->
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, millis.toLong(), intentFor(VisibilityReceiver.TIME))
      later.removeCallbacks(time)
      later.postDelayed(time, (millis.toLong() - System.currentTimeMillis()).coerceAtLeast(0))
    }

    Function("forgetEnd") {
      alarms.cancel(intentFor(VisibilityReceiver.TIME))
      later.removeCallbacksAndMessages(null)
    }

    // startLocationUpdatesAsync refuses any change from the background, also of a service that is already running.
    AsyncFunction("setOptions") { task: String, options: Map<String, Any?> ->
      val manager = appContext.legacyModule<TaskManagerInterface>() ?: return@AsyncFunction false
      val consumer = Class.forName(LOCATION_CONSUMER)
      if (!manager.taskHasConsumerOfClass(task, consumer)) return@AsyncFunction false
      manager.registerTask(task, consumer, options)
      return@AsyncFunction true
    }
  }

  /** The system can take ten seconds to show the notification of a service that has just started. */
  private fun addButton(task: String, label: String, tries: Int) {
    val shown = notifications.activeNotifications.find { it.notification.channelId?.endsWith(":$task") == true }
    if (shown == null) {
      if (tries > 1) later.postDelayed({ addButton(task, label, tries - 1) }, BUTTON_WAIT_MS)
      return
    }
    if (!shown.notification.actions.isNullOrEmpty()) return
    val icon = Icon.createWithResource(context, android.R.drawable.ic_menu_close_clear_cancel)
    val button = Notification.Action.Builder(icon, label, intentFor(VisibilityReceiver.HIDE)).build()
    val withButton = Notification.Builder.recoverBuilder(context, shown.notification).addAction(button).build()
    notifications.notify(shown.tag, shown.id, withButton)
  }

  private fun intentFor(action: String): PendingIntent = PendingIntent.getBroadcast(
    context,
    0,
    Intent(context, VisibilityReceiver::class.java).setAction(action),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )

  private companion object {
    const val BUTTON_TRIES = 15
    const val BUTTON_WAIT_MS = 1_000L
  }
}

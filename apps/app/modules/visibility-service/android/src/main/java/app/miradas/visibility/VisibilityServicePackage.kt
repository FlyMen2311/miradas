package app.miradas.visibility

import android.app.Application
import android.content.Context
import android.util.Log
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package
import expo.modules.interfaces.taskManager.TaskServiceProviderHelper

internal const val LOCATION_CONSUMER = "expo.modules.location.taskConsumers.LocationTaskConsumer"

/** The same name as in location-task.ts. */
private const val TASK = "visibility"

/**
 * Being visible lives in the memory of the app. A new process does not have it: the system killed the one before, and
 * starts its service again by itself. Its notification would say that this person is visible when nobody is told, and in
 * the background the app's own code may never load to take it down. So a new process always begins without it.
 */
class VisibilityServicePackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> =
    listOf(object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) = endWhatWasLeft(application)
    })

  private fun endWhatWasLeft(application: Application) {
    try {
      val service = TaskServiceProviderHelper.getTaskServiceImpl(application) ?: return
      val consumer = Class.forName(LOCATION_CONSUMER)
      val app = application.packageName
      if (service.taskHasConsumerOfClass(TASK, app, consumer)) {
        service.unregisterTask(TASK, app, consumer)
        Log.i("VisibilityService", "Ended what the process before left")
      }
    } catch (e: Exception) {
      // The app must open anyway; it stops the task as well when it loads.
      Log.w("VisibilityService", "Could not end what was left", e)
    }
  }
}

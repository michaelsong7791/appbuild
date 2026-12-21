package app.forgefit

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/**
 * Runs while a workout is open. Without it Android freezes the app shortly after the screen turns off, which
 * silences the rest timer and drops heart rate and reps coming from the watch.
 */
class WorkoutService : Service() {
    companion object {
        @Volatile var running = false; private set
        private const val ID = 40
        fun start(ctx: Context, title: String) { runCatching { ctx.startForegroundService(Intent(ctx, WorkoutService::class.java).putExtra("title", title)) } }
        fun stop(ctx: Context) { runCatching { ctx.stopService(Intent(ctx, WorkoutService::class.java)) } }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel("workout", "Workout in progress", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
            val open = PendingIntent.getActivity(this, 10, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val n: Notification = NotificationCompat.Builder(this, "workout").setSmallIcon(R.drawable.ic_launcher_fg)
                .setContentTitle(intent?.getStringExtra("title")?.ifBlank { null } ?: "Workout").setContentText("Workout in progress")
                .setOngoing(true).setContentIntent(open).build()
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(ID, n)
            running = true
        } catch (e: Exception) { stopSelf() }
        return START_NOT_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) { stopSelf() }
    override fun onDestroy() { running = false; super.onDestroy() }
}

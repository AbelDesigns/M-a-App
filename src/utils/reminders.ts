import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const DAILY_REMINDER_ID = 7001;

export interface ReminderSyncResult {
  ok: boolean;
  message: string;
}

export function parseReminderTime(timeStr: string): {
  hour: number;
  minute: number;
} {
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return { hour: 20, minute: 0 };
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  return { hour, minute };
}

export function formatReminderTime12h(timeStr: string): string {
  const { hour, minute } = parseReminderTime(timeStr);
  const period = hour >= 12 ? 'p. m.' : 'a. m.';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

/**
 * Schedules or cancels Mía's gentle daily offline reminder on Android/iOS.
 */
export async function syncDailyReminder(
  enabled: boolean,
  timeStr: string
): Promise<ReminderSyncResult> {
  const formattedTime = formatReminderTime12h(timeStr);

  if (!Capacitor.isNativePlatform()) {
    return {
      ok: true,
      message: enabled
        ? `Guardado: en Android te avisaremos cada día a las ${formattedTime}.`
        : 'Recordatorio diario desactivado.',
    };
  }

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_ID }],
    });

    if (!enabled) {
      return { ok: true, message: 'Recordatorio diario desactivado.' };
    }

    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return {
        ok: false,
        message: 'Activa el permiso de notificaciones en Ajustes para recibir avisos.',
      };
    }

    const { hour, minute } = parseReminderTime(timeStr);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          title: 'Mía · 1 minuto para ti',
          body: '¿Cómo fue tu día hoy? Anota tus gastos o cierra en $0 con calma.',
          schedule: {
            on: { hour, minute },
            allowWhileIdle: true,
          },
        },
      ],
    });

    return {
      ok: true,
      message: `Listo: te avisaremos todos los días a las ${formattedTime}.`,
    };
  } catch {
    return {
      ok: false,
      message: 'No se pudo programar el recordatorio en este momento.',
    };
  }
}

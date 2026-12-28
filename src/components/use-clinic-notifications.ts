import { useCallback, useEffect, useRef, useState } from 'react';
import { useActiveClinic } from './clinic-access';
import { useAuth } from './auth-provider';
import { DEFAULT_NOTIFICATION_SETTINGS, type NotificationSettings } from './notification-settings';
import { notificationPayload, notificationPreferences, notificationsError, type StoredClinicNotifications } from '@/lib/clinic-notifications-model';
import { getClinicNotifications, saveClinicNotifications } from '@/lib/clinic-notifications-repository';

export function useClinicNotifications(canManage: boolean) {
  const { clinic } = useActiveClinic();
  const { session } = useAuth();
  const [stored, setStored] = useState<StoredClinicNotifications | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const generation = useRef(0);
  const userId = session?.user.id;
  const snapshot = canManage && stored?.clinic_id === clinic.id ? stored : null;
  useEffect(() => {
    const version = ++generation.current;
    if (canManage) void getClinicNotifications(clinic.id).then(row => {
      if (generation.current === version) { setStored(row); setError(''); }
    }).catch(failure => { if (generation.current === version) setError(notificationsError(failure)); });
    return () => { generation.current = version + 1; };
  }, [clinic.id, userId, canManage]);
  const reloadNotifications = useCallback(async () => {
    if (lock.current || !canManage) return;
    const version = generation.current;
    lock.current = true; setBusy(true); setError('');
    try {
      const row = await getClinicNotifications(clinic.id);
      if (version !== generation.current) return;
      setStored(row); return notificationPreferences(row.preferences);
    } catch (failure) { if (version === generation.current) setError(notificationsError(failure)); }
    finally { lock.current = false; setBusy(false); }
  }, [clinic.id, canManage]);
  const saveNotifications = async (draft: NotificationSettings) => {
    if (lock.current || !canManage || !snapshot || error) throw new Error('Carga las preferencias y revisa tus permisos antes de guardar.');
    const payload = notificationPayload(clinic.id, draft, snapshot.revision);
    const version = generation.current;
    lock.current = true; setBusy(true);
    try {
      const row = await saveClinicNotifications(payload);
      if (version !== generation.current) throw new Error('La clínica o la sesión cambió.');
      setStored(row); setError(''); return notificationPreferences(row.preferences);
    } catch (failure) { throw new Error(notificationsError(failure)); }
    finally { lock.current = false; setBusy(false); }
  };
  return { notifications: snapshot ? notificationPreferences(snapshot.preferences) : notificationPreferences(DEFAULT_NOTIFICATION_SETTINGS), notificationClinicId: clinic.id, notificationsReady: !!snapshot, notificationsLoading: canManage && !snapshot && !error, notificationsError: error, notificationsSaving: busy, reloadNotifications, saveNotifications };
}

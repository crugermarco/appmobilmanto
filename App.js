import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, FlatList, StatusBar, TouchableOpacity, Alert, RefreshControl, Animated } from 'react-native';
import { registerRootComponent } from 'expo';
import { supabase } from './src/supabase';
import { registerForPushNotificationsAsync, triggerAlertNotification } from './src/notificationService';

export default function App() {
  const [solicitudes, setSolicitudes] = useState([]);
  const [statusText, setStatusText] = useState('Conectando a Supabase...');
  const [refreshing, setRefreshing] = useState(false);
  const [activeToast, setActiveToast] = useState(null);
  const toastAnim = useRef(new Animated.Value(-100)).current;
  const technicianName = 'Técnico Móvil';

  useEffect(() => {
    registerForPushNotificationsAsync();
    fetchSolicitudes();

    // Suscripción en tiempo real a la tabla 'solicitudes'
    const channelName = 'solicitudes-realtime-' + Date.now();
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'solicitudes' },
        (payload) => {
          console.log('Cambio en solicitudes (Realtime):', payload);
          fetchSolicitudes();

          if (payload.eventType === 'INSERT') {
            const nueva = payload.new;
            showToast(nueva);
            triggerAlertNotification(
              `⚠️ Alerta: ${nueva.maquina_nombre || 'Máquina'}`,
              `Prioridad: ${nueva.prioridad || 'Normal'} - ${nueva.descripcion || 'Sin descripción'}`
            );
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setStatusText('🟢 En tiempo real (Conectado)');
        } else {
          setStatusText(`🟡 Estado: ${status}`);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const showToast = (alertData) => {
    setActiveToast(alertData);
    Animated.spring(toastAnim, {
      toValue: 0,
      useNativeDriver: true,
      friction: 8,
    }).start();

    // Ocultar automáticamente después de 8 segundos si no se interactúa
    setTimeout(() => {
      hideToast();
    }, 8000);
  };

  const hideToast = () => {
    Animated.timing(toastAnim, {
      toValue: -150,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setActiveToast(null));
  };

  const fetchSolicitudes = async () => {
    setRefreshing(true);
    try {
      const { data, error } = await supabase
        .from('solicitudes')
        .select('*')
        .order('fecha_solicitud', { ascending: false });

      if (error) throw error;
      setSolicitudes(data || []);
      setStatusText('🟢 Conectado - ' + (data?.length || 0) + ' solicitudes');
    } catch (e) {
      console.error('Error cargando solicitudes:', e);
      setStatusText('Error al cargar datos');
    } finally {
      setRefreshing(false);
    }
  };

  const acceptJob = async (solicitudId) => {
    try {
      const { error } = await supabase
        .from('solicitudes')
        .update({
          aceptado_por: technicianName,
          notificado: true
        })
        .eq('solicitud_id', solicitudId);

      if (error) throw error;
      Alert.alert('Éxito', 'Has aceptado esta solicitud.');
      hideToast();
      fetchSolicitudes();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const resolveJob = async (solicitudId) => {
    try {
      const { error } = await supabase
        .from('solicitudes')
        .update({
          estatus: 'ACTIVA',
          accion_realizada: 'Reparado desde el celular',
          tecnico: technicianName,
          fecha_respuesta: new Date().toISOString()
        })
        .eq('solicitud_id', solicitudId);

      if (error) throw error;
      Alert.alert('Éxito', 'Máquina marcada como ACTIVA.');
      hideToast();
      fetchSolicitudes();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* TOAST FLOTANTE BONITO */}
      {activeToast && (
        <Animated.View style={[styles.toastContainer, { transform: [{ translateY: toastAnim }] }]}>
          <View style={styles.toastGlow} />
          <View style={styles.toastContent}>
            <View style={styles.toastHeader}>
              <Text style={styles.toastTitle}>🚨 NUEVA SOLICITUD DE SERVICIO</Text>
              <TouchableOpacity onPress={hideToast}>
                <Text style={styles.toastClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.toastMachine}>Máquina: {activeToast.maquina_nombre}</Text>
            <Text style={styles.toastDesc}>{activeToast.descripcion || 'Sin descripción'}</Text>
            <View style={styles.toastActions}>
              <TouchableOpacity style={styles.toastBtnAccept} onPress={() => acceptJob(activeToast.solicitud_id)}>
                <Text style={styles.toastBtnText}>✓ Aceptar Trabajo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      )}

      <View style={styles.header}>
        <Text style={styles.headerTitle}>🛠️ Alertas de Mantenimiento</Text>
        <Text style={styles.status}>{statusText}</Text>
        <TouchableOpacity style={styles.btnRefresh} onPress={fetchSolicitudes}>
          <Text style={styles.btnRefreshText}>🔄 Recargar Datos</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.subTitle}>Lista de Solicitudes:</Text>

      <FlatList
        data={solicitudes}
        keyExtractor={(item) => item.solicitud_id || item.id?.toString() || Math.random().toString()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchSolicitudes} tintColor="#38bdf8" />}
        renderItem={({ item }) => {
          const isMT = item.estatus === 'MT';
          return (
            <View style={[styles.card, isMT ? styles.cardMT : styles.cardActive]}>
              <View style={styles.cardHeader}>
                <Text style={styles.machineName}>{item.maquina_nombre || 'Máquina'}</Text>
                <Text style={[styles.badge, isMT ? styles.badgeMT : styles.badgeActive]}>
                  {item.estatus || 'ACTIVA'}
                </Text>
              </View>

              <Text style={styles.desc}>Problema: {item.descripcion || 'Sin descripción'}</Text>
              <Text style={styles.info}>Prioridad: {item.prioridad || 'N/A'}</Text>
              <Text style={styles.info}>Solicitante: {item.usuario || 'Sistema'}</Text>
              {item.aceptado_por && (
                <Text style={styles.accepted}>👤 Aceptado por: {item.aceptado_por}</Text>
              )}

              <View style={styles.actions}>
                {isMT && !item.aceptado_por && (
                  <TouchableOpacity style={styles.btnAccept} onPress={() => acceptJob(item.solicitud_id)}>
                    <Text style={styles.btnText}>Aceptar</Text>
                  </TouchableOpacity>
                )}
                {isMT && (
                  <TouchableOpacity style={styles.btnResolve} onPress={() => resolveJob(item.solicitud_id)}>
                    <Text style={styles.btnText}>Resolver</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>No hay solicitudes registradas.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: 40,
    paddingHorizontal: 16,
  },
  toastContainer: {
    position: 'absolute',
    top: 55,
    left: 16,
    right: 16,
    zIndex: 99999,
    backgroundColor: 'rgba(15, 23, 42, 0.98)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#ef4444',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 20,
    overflow: 'hidden',
  },
  toastContent: {
    padding: 16,
  },
  toastHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  toastTitle: {
    color: '#ef4444',
    fontWeight: 'bold',
    fontSize: 14,
  },
  toastClose: {
    color: '#94a3b8',
    fontSize: 18,
    fontWeight: 'bold',
  },
  toastMachine: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  toastDesc: {
    color: '#cbd5e1',
    fontSize: 13,
    marginBottom: 12,
  },
  toastActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  toastBtnAccept: {
    backgroundColor: '#3b82f6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  toastBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  header: {
    marginBottom: 15,
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e2e8f0',
    textAlign: 'center',
  },
  status: {
    fontSize: 12,
    textAlign: 'center',
    color: '#94a3b8',
    marginTop: 4,
  },
  btnRefresh: {
    marginTop: 8,
    backgroundColor: '#3b82f6',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  btnRefreshText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  subTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#cbd5e1',
    marginBottom: 8,
  },
  card: {
    backgroundColor: '#1e293b',
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardMT: {
    borderLeftWidth: 6,
    borderLeftColor: '#ef4444',
  },
  cardActive: {
    borderLeftWidth: 6,
    borderLeftColor: '#10b981',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  machineName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  badge: {
    fontSize: 12,
    fontWeight: 'bold',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeMT: {
    backgroundColor: '#7f1d1d',
    color: '#fca5a5',
  },
  badgeActive: {
    backgroundColor: '#065f46',
    color: '#6ee7b7',
  },
  desc: {
    fontSize: 14,
    color: '#cbd5e1',
    marginBottom: 4,
  },
  info: {
    fontSize: 12,
    color: '#94a3b8',
  },
  accepted: {
    fontSize: 12,
    color: '#38bdf8',
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  btnAccept: {
    backgroundColor: '#3b82f6',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  btnResolve: {
    backgroundColor: '#10b981',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  btnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    color: '#64748b',
    marginTop: 30,
  },
});

registerRootComponent(App);


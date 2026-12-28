import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useClinicStore } from './clinic-store';
import { appColor } from './app-colors';
import { accountPhotoForMember } from './account-model';

export function MemberAvatar({ memberId, name, initials, size = 46 }: { memberId: string; name: string; initials: string; size?: number }) {
  const { profile } = useClinicStore();
  const photo = accountPhotoForMember(profile, memberId);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  return <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
    {photo && failedPhoto !== photo ? <Image key={`${memberId}:${photo}`} source={{ uri: photo }} contentFit="cover" accessibilityLabel={`Foto de ${name}`} style={StyleSheet.absoluteFill} onError={() => setFailedPhoto(photo)} /> : <Text style={[s.initials, { fontSize: size < 32 ? 9 : 15 }]}>{initials}</Text>}
  </View>;
}

const s = StyleSheet.create({
  avatar: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#EEECFF', 'surface') },
  initials: { fontFamily: 'Inter', fontWeight: '600', color: appColor('#6D5DFB', 'text') },
});

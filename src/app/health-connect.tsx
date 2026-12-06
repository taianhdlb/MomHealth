import { useState } from "react";
import { router } from "expo-router";
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { ActivityIndicator, Card, Checkbox, HelperText, Icon, List, Switch, Text, TextInput } from "react-native-paper";
import { AppButton as Button, AppSegments as SegmentedButtons, appColors } from "../components/AppScreen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { connectionSchema, providerLabels } from "../features/health/connection-schema";
import { connectHealth, disconnectHealth, setAutomaticSync, syncHealth } from "../features/health/health-sync";
import { useHealthSync } from "../features/health/use-health-sync";

export default function HealthConnectScreen() {
  const insets = useSafeAreaInsets();
  const sync = useHealthSync();
  const [provider, setProvider] = useState("google-health");
  const [account, setAccount] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [patientId, setPatientId] = useState("");
  const [token, setToken] = useState("");
  const [consent, setConsent] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  async function save() {
    const parsed = connectionSchema.safeParse({ provider, account, endpoint, patientId, token, consent, autoSync });
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map(issue => [String(issue.path[0]), issue.message]))); return; }
    setErrors({});
    try { await connectHealth(parsed.data); setToken(""); setConsent(false); setEditing(false); }
    catch { setErrors({ root: "Chưa lưu được kết nối. Thông tin vẫn còn để thử lại." }); }
  }
  function edit() {
    const current = sync.connection;
    if (!current) return;
    setProvider(current.provider); setAccount(current.account); setEndpoint(current.endpoint); setPatientId(current.patientId); setAutoSync(current.autoSync);
    setToken(""); setConsent(false); setErrors({}); setEditing(true);
  }
  async function disconnect() {
    setDisconnecting(false);
    try { await disconnectHealth(); setEditing(false); setToken(""); setConsent(false); setErrors({}); }
    catch { setErrors({ root: "Chưa xóa được token. Kết nối chưa được ngắt; hãy thử lại." }); }
  }
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}><Icon source="heart-pulse" size={32} color="#207B68" /></View>
        <Text variant="headlineSmall" style={styles.heading}>Dữ liệu thật. Ít nhập tay hơn.</Text>
        <Text style={styles.muted}>Kết nối nguồn bạn đã cho phép để đưa chỉ số sức khỏe về một nhật ký.</Text>
      </View>
      {!sync.ready ? <ActivityIndicator accessibilityLabel="Đang đọc kết nối" /> : <>
        {sync.connection && <Card mode="outlined" style={styles.card}><Card.Content style={styles.group}>
          <View style={styles.row}><Icon source="link-variant" size={26} color="#207B68" /><View style={styles.flex}>
            <Text variant="titleMedium">{providerLabels[sync.connection.provider]}</Text><Text style={styles.muted}>{sync.connection.account}</Text>
          </View></View>
          <Text>{sync.lastSyncedAt ? `Đồng bộ gần nhất: ${new Date(sync.lastSyncedAt).toLocaleString("vi-VN")}` : "Đã cấu hình · chưa đồng bộ thành công"}</Text>
          <View style={styles.row}><View style={styles.flex}><Text variant="titleMedium">Tự động cập nhật</Text><Text style={styles.muted}>Mỗi 15 phút khi đang mở ứng dụng.</Text></View>
            <Switch value={sync.connection.autoSync} disabled={sync.busy} accessibilityLabel="Tự động cập nhật sức khỏe" onValueChange={value => { void setAutomaticSync(value).catch(() => setErrors({ root: "Chưa lưu được tùy chọn tự động cập nhật." })); }} />
          </View>
          <Button mode="contained" icon="sync" contentStyle={styles.button} loading={sync.busy} disabled={sync.busy} onPress={() => { void syncHealth(); }}>Đồng bộ ngay</Button>
          <Button mode="outlined" icon="notebook-heart-outline" onPress={() => router.navigate("/health-log")}>Xem nhật ký sức khỏe</Button>
          <View style={styles.actions}><Button icon="key-outline" disabled={sync.busy} onPress={edit}>Cập nhật token</Button><Button textColor="#A13D37" disabled={sync.busy} onPress={() => setDisconnecting(true)}>Ngắt kết nối</Button></View>
        </Card.Content></Card>}
        {(sync.busy || sync.error || sync.message || sync.warnings.length > 0) && <Card mode="outlined" style={styles.card}><Card.Content style={styles.group}>
          {sync.busy && <Text accessibilityLiveRegion="polite">Đang lấy dữ liệu từ nguồn…</Text>}
          {!!sync.error && <HelperText type="error" style={styles.notice} accessibilityLiveRegion="polite">{sync.error}</HelperText>}
          {!!sync.message && <Text accessibilityLiveRegion="polite">{sync.message}</Text>}
          {sync.warnings.map((warning, index) => <Text key={index} style={styles.warning}>{warning}</Text>)}
        </Card.Content></Card>}
        {(!sync.connection || editing) && <Card mode="outlined" style={styles.card}><Card.Content style={styles.group}>
          <Text variant="titleLarge">{editing ? "Cập nhật kết nối" : "Chọn nguồn sức khỏe"}</Text>
          <SegmentedButtons value={provider} onValueChange={value => { setProvider(value); setErrors({}); }} buttons={[
            { value: "google-health", label: "Google / Fitbit", disabled: sync.busy }, { value: "fhir", label: "FHIR", disabled: sync.busy },
          ]} />
          <Text style={styles.muted}>{provider === "google-health" ? "Bước chân theo ngày, nhịp tim khi nghỉ, cân nặng và giấc ngủ từ Google Health API." : "Huyết áp, đường huyết, nhịp tim, cân nặng và SpO₂ từ hồ sơ FHIR R4 của đúng bệnh nhân."}</Text>
          <TextInput mode="outlined" label="Tên tài khoản / nguồn" accessibilityLabel="Tên tài khoản / nguồn" value={account} onChangeText={setAccount} disabled={sync.busy} error={!!errors.account} maxLength={80} />
          <Text variant="bodySmall" style={styles.muted}>Giữ cùng tên khi gia hạn token; dùng tên khác nếu đổi tài khoản để không trộn nhật ký.</Text>
          {!!errors.account && <HelperText type="error">{errors.account}</HelperText>}
          {provider === "fhir" && <>
            <TextInput mode="outlined" label="URL API FHIR (HTTPS)" accessibilityLabel="URL API FHIR (HTTPS)" value={endpoint} onChangeText={setEndpoint} autoCapitalize="none" autoCorrect={false} keyboardType="url" disabled={sync.busy} error={!!errors.endpoint} maxLength={2000} />
            {!!errors.endpoint && <HelperText type="error">{errors.endpoint}</HelperText>}
            <TextInput mode="outlined" label="Mã Patient FHIR" accessibilityLabel="Mã Patient FHIR" value={patientId} onChangeText={setPatientId} autoCapitalize="none" autoCorrect={false} disabled={sync.busy} error={!!errors.patientId} maxLength={64} />
            {!!errors.patientId && <HelperText type="error">{errors.patientId}</HelperText>}
          </>}
          <TextInput mode="outlined" label="Access token" accessibilityLabel="Access token" value={token} onChangeText={setToken} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="none" disabled={sync.busy} error={!!errors.token} maxLength={8192} />
          {!!errors.token && <HelperText type="error">{errors.token}</HelperText>}
          <List.Accordion title="Lấy thông tin kết nối ở đâu?" titleNumberOfLines={2} style={styles.accordion}>
            <View style={styles.group}>
              {provider === "google-health" ? <>
                <Text>1. Bật Google Health API cho Google Cloud project và cấu hình OAuth theo tài liệu của Google.</Text>
                <Text>2. Đăng nhập tài khoản có dữ liệu Fitbit, cho phép đọc activity_and_fitness, health_metrics_and_measurements và sleep.</Text>
                <Text>3. Lấy access token trong OAuth Playground rồi nhập tại đây. Không nhập client secret hoặc refresh token.</Text>
                <Button icon="open-in-new" onPress={() => { void Linking.openURL("https://developers.google.com/health/codelabs/make-your-first-api-call-using-oauth2-playground"); }}>Hướng dẫn Google Health</Button>
              </> : <>
                <Text>1. Xin URL FHIR R4, mã Patient và access token có quyền đọc Observation từ bệnh viện hoặc đơn vị cung cấp.</Text>
                <Text>2. Chỉ kết nối hồ sơ của bạn hoặc người đã đồng ý cho bạn quản lý.</Text>
                <Text>3. Nhập đúng URL gốc của API, không phải URL trang đăng nhập. Trên web, API cần cho phép CORS.</Text>
              </>}
              <Text style={styles.muted}>Token có thời hạn. Khi hết hạn, cập nhật token để tiếp tục; kết nối nâng cao này chưa hỗ trợ đăng nhập và tự gia hạn token.</Text>
            </View>
          </List.Accordion>
          <View style={styles.row}><View style={styles.flex}><Text>Tự động cập nhật khi mở ứng dụng</Text></View><Switch value={autoSync} onValueChange={setAutoSync} disabled={sync.busy} accessibilityLabel="Bật tự động đồng bộ" /></View>
          <View style={styles.row}>
            <Checkbox.Android status={consent ? "checked" : "unchecked"} onPress={() => setConsent(value => !value)} disabled={sync.busy} accessibilityLabel="Đồng ý kết nối dữ liệu sức khỏe" />
            <Text onPress={() => { if (!sync.busy) setConsent(value => !value); }} style={styles.flex}>Tôi có quyền truy cập hồ sơ này và đồng ý lấy chỉ số từ nguồn về thiết bị.</Text>
          </View>
          {!!errors.consent && <HelperText type="error">{errors.consent}</HelperText>}
          <Button mode="contained" icon="link-variant" contentStyle={styles.button} disabled={sync.busy} loading={sync.busy} onPress={() => { void save(); }}>{editing ? "Lưu kết nối mới" : "Kết nối và đồng bộ"}</Button>
          {editing && <Button disabled={sync.busy} onPress={() => { setEditing(false); setToken(""); setConsent(false); }}>Hủy thay đổi</Button>}
        </Card.Content></Card>}
        {!!errors.root && <HelperText type="error" accessibilityLiveRegion="polite">{errors.root}</HelperText>}
        <View style={styles.privacy}>
          <Icon source="shield-lock-outline" size={24} color="#207B68" />
          <View style={styles.flex}><Text variant="titleMedium">Bạn kiểm soát kết nối</Text>
            <Text style={styles.muted}>{Platform.OS === "web" ? "Token chỉ giữ trong phiên hiện tại; tải lại trang sẽ cần kết nối lại." : "Token được bảo vệ bằng SecureStore trên thiết bị."} Nhật ký chỉ số vẫn lưu cục bộ bằng AsyncStorage, chưa mã hóa.</Text>
            <Text style={styles.muted}>Chỉ đọc dữ liệu 30 ngày gần nhất; không gửi nhật ký bữa ăn hay hồ sơ của bạn lên nguồn. Apple Health và Health Connect trực tiếp cần development build, không có trong Expo Go.</Text>
          </View>
        </View>
        <Text variant="bodySmall" style={styles.muted}>Chỉ số dùng để theo dõi, không thay thế chẩn đoán hoặc tư vấn y tế.</Text>
      </>}
    </ScrollView>
    <Modal visible={disconnecting} transparent animationType="fade" accessibilityLabel="Xác nhận ngắt kết nối" onRequestClose={() => setDisconnecting(false)}>
      <View style={[styles.modal, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setDisconnecting(false)} accessible={false} importantForAccessibility="no" />
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text variant="titleLarge" accessibilityRole="header">Ngắt kết nối nguồn?</Text>
          <Text>Xóa token đã lưu và dừng tự động đồng bộ. Các chỉ số đã nhập về vẫn còn trong nhật ký.</Text>
          <View style={styles.actions}><Button onPress={() => setDisconnecting(false)}>Giữ kết nối</Button><Button textColor="#A13D37" onPress={() => { void disconnect(); }}>Ngắt kết nối</Button></View>
        </View>
      </View>
    </Modal>
  </KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appColors.background },
  content: { width: "100%", maxWidth: 800, alignSelf: "center", padding: 20, gap: 20 },
  hero: { gap: 12, paddingVertical: 8 }, heroIcon: { width: 60, height: 60, borderRadius: 20, backgroundColor: "#E4F2EC", alignItems: "center", justifyContent: "center" },
  heading: { fontWeight: "700", color: "#183D34" }, muted: { color: "#52645E", lineHeight: 24 },
  card: { backgroundColor: "#FFFFFF", borderColor: "#DDE7E1", borderRadius: 24 }, group: { gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 }, flex: { flex: 1 },
  button: { minHeight: 52 }, actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  privacy: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 16, backgroundColor: "#EAF2EE", borderRadius: 20 },
  warning: { color: "#80531F", lineHeight: 24 }, notice: { paddingHorizontal: 0 }, accordion: { backgroundColor: "#F6F8F5", borderRadius: 16 },
  modal: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24, backgroundColor: "rgba(0, 0, 0, 0.45)" },
  dialog: { width: "100%", maxWidth: 480, padding: 24, borderRadius: 24, gap: 20, backgroundColor: appColors.surface },
});

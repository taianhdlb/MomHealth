import { Linking, View } from "react-native";
import { Button, Card, Text } from "react-native-paper";
import type { StoredMeal } from "../meals/meal-storage";
import type { Profile } from "../profile/profile-storage";
import { generalSuggestions, healthyDietUrl, mealInsights } from "./daily-summary";

export default function Suggestions({ meals, profile }: { meals: StoredMeal[]; profile: Profile }) {
  return <Card><Card.Title title="Gợi ý dinh dưỡng" /><Card.Content style={{ gap: 12 }}>
    {mealInsights(meals, profile).map(message => <Text key={message}>{message}</Text>)}
    <View style={{ gap: 8 }}><Text variant="titleMedium">Dinh dưỡng hằng ngày</Text>
      <Text>{generalSuggestions[profile.priority]}</Text>
      <Text variant="bodySmall">Thông tin tham khảo, không thay thế hướng dẫn dinh dưỡng cá nhân.</Text>
    </View>
    {!!profile.careNote && <><Text variant="titleMedium">Ghi chú của bạn</Text><Text>{profile.careNote}</Text></>}
  </Card.Content><Card.Actions><Button onPress={() => void Linking.openURL(healthyDietUrl)}>Tham khảo WHO</Button></Card.Actions></Card>;
}

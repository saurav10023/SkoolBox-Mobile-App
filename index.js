import { AppRegistry } from 'react-native';
import Main from '@/Main';
import { registerBackgroundNotificationHandler } from '@/utils/notifications';
import { name as appName } from './app.json';

registerBackgroundNotificationHandler();

AppRegistry.registerComponent(appName, () => Main);
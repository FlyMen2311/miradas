import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class VisibilityService extends NativeModule<{ onHide(): void; onTime(): void }> {
  addButton(task: string, label: string): void;
  endAt(millis: number): void;
  forgetEnd(): void;
  setOptions(task: string, options: Record<string, unknown>): Promise<boolean>;
}

/** Only on Android: an iPhone has no such service. */
export default requireOptionalNativeModule<VisibilityService>('VisibilityService');

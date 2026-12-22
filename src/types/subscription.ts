// 구독 목록·상세·캘린더가 같이 쓰는 구독 기본 필드
export interface HomeSubscription {
  id: string;
  name: string;
  amount: number;
  cycle: number;
  unit: '일' | '주' | '개월' | '년';
  nextDate?: Date;
  usage?: number;
  checked?: boolean;
}

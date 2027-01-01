// 스토리 모드 100편 (10장 × 10편). 한 편 = 제목줄 + 대화 4번 + 마무리
// 제목줄: 한국어 제목|영어 제목|친구|장소|상황(한)|상황(영)
// 대화줄: 친구의 말|번역|예시 답|예시 답 번역      마무리줄: =친구의 말|번역
const RAW=`
@새로운 시작|A New Beginning
새 열쇠|The New Key|Sophia|room|작은 원룸에 이사 온 첫날, 이웃이 문을 두드려요.|Your first day in the studio. A neighbor knocks.
Hello! Did you just move in today?|안녕하세요! 오늘 막 이사 오셨어요?|Yes, I moved in this morning.|네, 오늘 아침에 이사 왔어요.
How do you like your new room?|새 방은 마음에 드세요?|It is small, but I love the window.|작지만 창문이 정말 마음에 들어요.
Do you need any help with the boxes?|상자 옮기는 것 좀 도와드릴까요?|Yes, please. This one is heavy.|네, 부탁해요. 이게 무거워요.
I live next door. What should I call you?|저는 옆집에 살아요. 뭐라고 부르면 될까요?|Please call me Mina.|미나라고 불러 주세요.
=Welcome to the neighborhood! My café is just downstairs.|이웃이 된 걸 환영해요! 제 카페가 바로 아래층이에요.
첫 커피|The First Coffee|Sophia|cafe|Sophia의 카페에 처음 들렀어요.|Your first visit to Sophia's café.
You came! What can I make for you?|와 주셨네요! 뭘 만들어 드릴까요?|A warm latte, please.|따뜻한 라테 주세요.
Would you like something sweet with it?|달콤한 것도 같이 드릴까요?|Yes, a piece of cake, please.|네, 케이크 한 조각 주세요.
Where would you like to sit?|어디에 앉으시겠어요?|I would like to sit by the window.|창가에 앉고 싶어요.
How is the coffee? Be honest!|커피 어때요? 솔직하게 말해 줘요!|It is delicious. I will come again.|맛있어요. 또 올게요.
=The first cup is on the house. Welcome, neighbor!|첫 잔은 제가 살게요. 환영해요, 이웃님!
사라진 고양이|The Missing Cat|Emma|garden|골목에서 누군가 고양이를 찾고 있어요.|Someone is looking for a cat in the alley.
Excuse me! Have you seen a small gray cat?|저기요! 작은 회색 고양이 보셨어요?|I think I saw one near the park.|공원 근처에서 본 것 같아요.
Really? When did you see it?|정말요? 언제 보셨어요?|About ten minutes ago.|10분쯤 전에요.
Could you come with me and look for it?|같이 가서 찾아봐 주실 수 있어요?|Of course. Let us go together.|물론이죠. 같이 가요.
Look, under the bench! How can we catch him?|저기 벤치 아래요! 어떻게 잡죠?|We can use some food.|먹을 것을 쓰면 돼요.
=You found him! I am Emma. I owe you a big favor.|찾았다! 저는 Emma예요. 큰 신세를 졌네요.
고장 난 전등|The Broken Light|Daniel|room|밤에 방 전등이 나가서 관리인을 불렀어요.|Your light goes out, so you call the manager.
Good evening. What seems to be the problem?|안녕하세요. 어떤 문제인가요?|The light in my room is broken.|제 방 전등이 고장 났어요.
When did it stop working?|언제부터 안 켜졌나요?|It stopped an hour ago.|한 시간 전에 꺼졌어요.
I can come tonight or tomorrow morning. Which is better?|오늘 밤이나 내일 아침에 갈 수 있어요. 언제가 좋으세요?|Tonight is better, please.|오늘 밤이 더 좋아요.
Done! Could you try the switch for me?|다 됐어요! 스위치를 한번 눌러 보시겠어요?|It works now. Thank you so much.|이제 켜져요. 정말 감사해요.
=My pleasure. Call me any time something breaks.|별말씀을요. 고장 나면 언제든 부르세요.
시장에서|At the Market|Olivia|shop|토요일 아침 시장에서 과일을 골라요.|Choosing fruit at the Saturday market.
Good morning! Everything is fresh today. What are you looking for?|좋은 아침이에요! 오늘 다 싱싱해요. 뭐 찾으세요?|I am looking for some apples.|사과를 찾고 있어요.
Red or green? Which do you prefer?|빨간 거요, 초록 거요? 어느 게 좋으세요?|I prefer the red ones.|빨간 게 좋아요.
How many would you like?|몇 개 드릴까요?|Five, please. How much are they?|다섯 개 주세요. 얼마예요?
Four dollars. What will you make with them?|4달러예요. 이걸로 뭘 만드실 거예요?|I will make an apple pie.|사과파이를 만들 거예요.
=Yum! Take one more for free, and save me a slice.|맛있겠다! 하나 더 드릴게요. 한 조각 남겨 줘요.
비 오는 날|A Rainy Day|Sophia|cafe|갑자기 비가 와서 카페로 뛰어 들어왔어요.|Sudden rain sends you running into the café.
Oh no, you are wet! Did you forget your umbrella?|이런, 다 젖었네요! 우산을 깜빡했어요?|Yes, I left it at home.|네, 집에 두고 왔어요.
Here is a towel. Are you cold?|여기 수건이요. 춥지 않아요?|A little. Can I have some hot tea?|조금요. 따뜻한 차 한 잔 주시겠어요?
Coming up. What do you like to do on rainy days?|금방 드릴게요. 비 오는 날엔 뭘 하는 걸 좋아해요?|I like to listen to music.|음악 듣는 걸 좋아해요.
It may rain all day. How will you get home?|종일 올지도 몰라요. 집에 어떻게 갈 거예요?|May I borrow an umbrella?|우산을 빌려도 될까요?
=Of course. Just bring it back with a good story.|그럼요. 재밌는 이야기랑 같이 돌려줘요.
길을 묻는 여행자|The Lost Traveler|James|garden|지도를 든 신사가 길을 물어요.|A gentleman with a map asks the way.
Pardon me. Is the train station far from here?|실례합니다. 기차역이 여기서 먼가요?|No, it is about ten minutes on foot.|아니요, 걸어서 10분쯤이에요.
Which way should I go?|어느 쪽으로 가야 하나요?|Go straight and turn left at the bank.|쭉 가다가 은행에서 왼쪽으로 도세요.
I see. Is there a good place to eat on the way?|그렇군요. 가는 길에 식사하기 좋은 곳이 있나요?|Yes, there is a nice café on the corner.|네, 모퉁이에 좋은 카페가 있어요.
You know this town well. How long have you lived here?|동네를 잘 아시네요. 얼마나 사셨어요?|I have lived here for two weeks.|2주 됐어요.
=Two weeks? You sound like a local already. I am James.|2주요? 벌써 동네 분 같네요. 저는 James입니다.
첫 저녁 초대|The First Dinner Guest|Emma|room|고양이 일로 고마웠던 Emma가 저녁에 놀러 왔어요.|Emma comes over to thank you for finding her cat.
It smells wonderful in here! What are you cooking?|냄새가 정말 좋아요! 뭘 만들고 있어요?|I am making chicken soup.|닭고기 수프를 만들고 있어요.
Can I help you with something?|제가 도와줄 거 있어요?|Could you cut the bread, please?|빵 좀 잘라 주시겠어요?
This soup is amazing. Who taught you to cook?|수프가 정말 맛있어요. 누구한테 요리를 배웠어요?|My mother taught me.|어머니께 배웠어요.
I brought some flowers. Where should I put them?|꽃을 가져왔어요. 어디에 둘까요?|Please put them on the table.|탁자 위에 놓아 주세요.
=Your home already feels warm. Next time, my turn to cook!|집이 벌써 따뜻한 느낌이에요. 다음엔 제가 요리할게요!
잃어버린 지갑|The Lost Wallet|Daniel|cafe|카페 의자 밑에서 지갑을 발견했어요.|You find a wallet under a café chair.
Excuse me, have you seen a brown wallet?|실례지만 갈색 지갑 못 보셨나요?|Yes, I found it under the chair.|네, 의자 밑에서 찾았어요.
Oh, thank goodness! Is everything still inside?|정말 다행이에요! 안에 다 그대로 있나요?|I did not open it. Please check.|열어 보지 않았어요. 확인해 보세요.
It is all here. How can I thank you?|다 있네요. 어떻게 보답하면 좋을까요?|You do not have to. I am happy to help.|괜찮아요. 도울 수 있어서 기뻐요.
Please, let me at least buy you a drink. What would you like?|그럼 음료라도 사게 해 주세요. 뭐 드시겠어요?|An orange juice would be nice.|오렌지 주스 좋겠네요.
=Honest people are rare. I work at the Grand Hotel. Visit us any time!|정직한 분은 드물죠. 저는 그랜드 호텔에서 일해요. 언제든 오세요!
동네 사람들|My Neighbors|Sophia|garden|작은 골목 파티에서 이웃들에게 인사해요.|You greet everyone at a small street party.
Everyone wants to meet you! Are you nervous?|다들 당신을 만나고 싶어 해요! 떨려요?|A little, but I am excited.|조금요, 하지만 설레요.
How would you introduce yourself to them?|사람들에게 자기소개를 어떻게 할래요?|Hi, I am Mina. I love cooking and walking.|안녕하세요, 미나예요. 요리와 산책을 좋아해요.
What do you like most about this neighborhood?|이 동네에서 뭐가 제일 좋아요?|The people here are very kind.|여기 사람들이 정말 친절해요.
Let us take a group photo! What should we all say?|단체 사진 찍어요! 다 같이 뭐라고 할까요?|Let us say, hello, new life!|안녕, 새로운 인생! 이라고 해요.
=Hello, new life! I think your story is just beginning.|안녕, 새로운 인생! 당신의 이야기는 이제 시작인 것 같아요.
@나를 찾는 옷장|Finding My Style
옷장 앞에서|In Front of the Closet|Emma|room|Emma가 옷장 정리를 도와주러 왔어요.|Emma helps you sort your closet.
Wow, so many clothes! Which one do you wear most?|와, 옷이 많네요! 뭘 제일 자주 입어요?|I wear this white shirt almost every day.|이 흰 셔츠를 거의 매일 입어요.
And this old coat? Why do you keep it?|이 낡은 코트는요? 왜 간직하고 있어요?|It was a gift from my sister.|언니가 준 선물이에요.
What color do you want to try this year?|올해는 어떤 색에 도전하고 싶어요?|I want to try something green.|초록색에 도전하고 싶어요.
Should we give these away or keep them?|이 옷들은 나눠 줄까요, 간직할까요?|Let us give them away.|나눠 줘요.
=Perfect. Now there is room for the new you!|완벽해요. 이제 새로운 당신을 위한 자리가 생겼어요!
작은 사이즈|A Smaller Size|Emma|shop|마음에 드는 원피스가 조금 커요.|The dress you like is a little big.
That dress looks lovely on you! How does it feel?|원피스가 정말 잘 어울려요! 입어 보니 어때요?|I like it, but it is a little big.|마음에 드는데 조금 커요.
Let me check. What size do you usually wear?|확인해 볼게요. 보통 무슨 사이즈 입으세요?|I usually wear a small.|보통 스몰을 입어요.
We have a small in blue or black. Which one?|스몰은 파란색이나 검은색이 있어요. 어느 걸로 할까요?|The blue one, please.|파란 걸로 주세요.
Much better! Will you wear it somewhere special?|훨씬 좋아요! 특별한 곳에 입고 가세요?|Yes, I will wear it to a party.|네, 파티에 입고 갈 거예요.
=Then you need the right shoes, too. Follow me!|그럼 어울리는 신발도 필요하죠. 따라오세요!
미용실의 결심|A New Haircut|Olivia|shop|머리를 바꿔 보기로 했어요.|You decide to change your hair.
Have a seat! What are we doing with your hair today?|앉으세요! 오늘 머리는 어떻게 할까요?|I want to cut it short.|짧게 자르고 싶어요.
How short? To your shoulders or shorter?|얼마나 짧게요? 어깨까지, 아니면 더요?|To my shoulders, please.|어깨까지요.
Big change! What made you decide?|큰 변화네요! 어떻게 결심했어요?|I wanted to feel fresh.|산뜻한 기분을 느끼고 싶었어요.
Take a look in the mirror. What do you think?|거울 한번 보세요. 어때요?|I love it. I look younger!|정말 좋아요. 더 젊어 보여요!
=You do! Now go out and show everyone.|정말 그래요! 이제 나가서 모두에게 보여 줘요.
영수증 소동|The Receipt Trouble|Emma|shop|영수증에 이상한 금액이 찍혔어요.|There is a strange charge on your receipt.
Hello again! Is something wrong with the receipt?|또 오셨네요! 영수증에 문제가 있나요?|Yes, I think you charged me twice.|네, 두 번 계산된 것 같아요.
I am so sorry. How many scarves did you buy?|정말 죄송해요. 스카프를 몇 개 사셨죠?|I only bought one.|하나만 샀어요.
You are right. Would you like cash or a card refund?|맞네요. 현금으로 드릴까요, 카드로 환불해 드릴까요?|A card refund is fine.|카드 환불이면 돼요.
Thank you for being so patient. May I offer you a small gift?|기다려 주셔서 감사해요. 작은 선물을 드려도 될까요?|That is very kind of you. Thank you.|정말 친절하시네요. 감사해요.
=You stayed so calm. That is real style.|정말 침착하셨어요. 그게 진짜 멋이죠.
친구의 생일 선물|A Birthday Gift|Olivia|shop|Sophia의 생일 선물을 Olivia와 골라요.|Choosing Sophia's birthday gift with Olivia.
Sophia's birthday is on Friday! What does she like?|금요일이 Sophia 생일이에요! 뭘 좋아할까요?|She likes coffee and flowers.|커피와 꽃을 좋아해요.
This cup or this vase? Which is better?|이 컵이요, 이 꽃병이요? 뭐가 나을까요?|The vase is better because she loves flowers.|꽃을 좋아하니까 꽃병이 나아요.
How much can we spend together?|둘이 합쳐 얼마까지 쓸까요?|About forty dollars.|40달러 정도요.
What should we write on the card?|카드에는 뭐라고 쓸까요?|Happy birthday to our favorite neighbor.|우리가 제일 좋아하는 이웃에게, 생일 축하해요.
=That is so sweet. She is going to cry!|정말 다정하네요. Sophia가 울겠어요!
구두 수선|Saving My Shoes|James|shop|아끼던 구두의 굽이 부러졌어요.|The heel of your favorite shoe breaks.
Oh dear. What happened to your shoe?|이런. 구두가 왜 그래요?|The heel broke on the stairs.|계단에서 굽이 부러졌어요.
Are you hurt? Can you walk?|다치진 않았어요? 걸을 수 있어요?|I am fine. Just a little surprised.|괜찮아요. 조금 놀랐을 뿐이에요.
You could buy a new pair or fix these. What will you do?|새로 사거나 고칠 수 있어요. 어떻게 할래요?|I want to fix them. They are my favorite.|고치고 싶어요. 제일 아끼는 거라서요.
I know a good repair shop. When do you need them?|좋은 수선집을 알아요. 언제 필요해요?|I need them by Friday night.|금요일 밤까지 필요해요.
=Wise choice. Good things deserve a second life.|현명해요. 좋은 물건은 두 번째 삶을 살 자격이 있죠.
깜짝 파티|The Surprise Party|Sophia|cafe|생일인 Sophia 몰래 파티를 준비했어요.|You planned a secret party for Sophia.
Why is it so dark in my café? Is anyone here?|카페가 왜 이렇게 어둡죠? 누구 있어요?|Surprise! Happy birthday, Sophia!|짜잔! 생일 축하해요, Sophia!
Oh my! Did you do all of this for me?|어머나! 이걸 다 절 위해 준비했어요?|Yes, we planned it together.|네, 다 같이 준비했어요.
I do not know what to say. Who made the cake?|뭐라고 해야 할지 모르겠어요. 케이크는 누가 만들었어요?|I made it last night.|제가 어젯밤에 만들었어요.
It is beautiful. What should I wish for?|정말 예뻐요. 무슨 소원을 빌까요?|Wish for a happy and healthy year.|행복하고 건강한 한 해를 빌어요.
=My wish already came true. I have friends like you.|제 소원은 벌써 이뤄졌어요. 여러분 같은 친구가 있으니까요.
패션 화보의 대타|The Last-Minute Model|Emma|garden|모델이 못 오게 되자 Emma가 부탁해요.|The model cannot come, so Emma asks you.
Help! My model is sick. Could you take her place?|도와줘요! 모델이 아파요. 대신 서 줄 수 있어요?|Me? I have never done this before.|제가요? 한 번도 해 본 적 없어요.
You will be great! What worries you the most?|잘할 거예요! 뭐가 제일 걱정돼요?|I do not know how to pose.|포즈를 어떻게 하는지 몰라요.
Just think of a happy memory. What comes to mind?|행복한 기억을 떠올려 봐요. 뭐가 생각나요?|A summer day at the beach.|바닷가에서 보낸 여름날이요.
That smile is perfect! How do you feel now?|그 미소 완벽해요! 지금 기분이 어때요?|I feel nervous but proud.|떨리지만 자랑스러워요.
=These photos are going on my wall. You were born for this!|이 사진들 벽에 걸 거예요. 타고났네요!
낡은 드레스의 비밀|The Secret of the Old Dress|Elizabeth|shop|빈티지 가게에서 만난 노부인이 드레스에 대해 이야기해요.|An elegant lady in a vintage shop talks about a dress.
That green dress was mine fifty years ago. Do you like it?|그 초록 드레스는 50년 전에 내 것이었어요. 마음에 들어요?|It is beautiful. It looks so elegant.|아름다워요. 정말 우아해 보여요.
I wore it to my first dance. Do you enjoy dancing?|첫 무도회 때 입었지요. 춤추는 거 좋아해요?|I like it, but I am not good at it.|좋아하지만 잘하지는 못해요.
Nobody is, at first. Why do you want this dress?|처음엔 다 그래요. 왜 이 드레스를 갖고 싶어요?|I want to start a new chapter in my life.|제 인생의 새 장을 시작하고 싶어요.
Then take good care of it. Will you promise me one thing?|그럼 소중히 해 줘요. 하나만 약속해 줄래요?|Yes, I promise. What is it?|네, 약속할게요. 뭔가요?
=Wear it on the day you feel most like yourself.|가장 나답다고 느끼는 날에 입어 줘요.
거울 속의 나|The Woman in the Mirror|Emma|shop|새 옷을 입고 거울 앞에 섰어요.|You stand before the mirror in your new dress.
Look at you! How do you feel in that dress?|정말 멋져요! 그 드레스 입으니 기분이 어때요?|I feel like a new person.|새사람이 된 기분이에요.
What has changed since you moved here?|이사 온 뒤로 뭐가 달라졌어요?|I am more confident now.|이제 더 자신감이 생겼어요.
What would you tell the old you?|예전의 당신에게 뭐라고 해 주고 싶어요?|Do not be afraid to try new things.|새로운 걸 두려워하지 마.
I am making a small collection. May I name one after you?|작은 컬렉션을 만들고 있어요. 하나에 당신 이름을 붙여도 될까요?|Really? I would be honored.|정말요? 영광이에요.
=Then it is settled. Your dress will be in the window on Monday.|그럼 결정이에요. 월요일에 진열창에 걸릴 거예요.
@정원의 친구들|Friends in the Garden
씨앗 한 봉지|A Packet of Seeds|Olivia|garden|공동 정원에 작은 자리를 얻었어요.|You get a small spot in the community garden.
This little spot is yours now! What will you plant?|이 작은 자리가 이제 당신 거예요! 뭘 심을래요?|I will plant tomatoes and roses.|토마토랑 장미를 심을래요.
Great mix! Have you grown anything before?|좋은 조합이에요! 전에 뭘 키워 본 적 있어요?|Yes, I had a small plant at home.|네, 집에서 작은 화분을 키웠어요.
How often should we water them?|물은 얼마나 자주 줘야 할까요?|Once a day in the morning.|아침에 하루 한 번이요.
It takes time to grow. Are you a patient person?|자라는 데 시간이 걸려요. 인내심이 있는 편이에요?|I am learning to be patient.|인내심을 배우는 중이에요.
=The garden will teach both of us. See you tomorrow morning!|정원이 우리 둘을 가르쳐 줄 거예요. 내일 아침에 봐요!
벌에 쏘였어요|The Bee Sting|Olivia|garden|정원에서 일하다 벌에 쏘였어요.|A bee stings you in the garden.
Ouch! What happened to your hand?|앗! 손이 왜 그래요?|A bee stung me.|벌에 쏘였어요.
Does it hurt a lot?|많이 아파요?|It hurts a little, but I am okay.|조금 아프지만 괜찮아요.
I have some ice in my bag. Do you want it?|가방에 얼음이 있어요. 필요해요?|Yes, please. That will help.|네, 주세요. 도움이 될 거예요.
Should we stop for today or keep working?|오늘은 그만할까요, 계속할까요?|Let us take a short break first.|먼저 잠깐 쉬어요.
=Good idea. Even the bees like your roses!|좋은 생각이에요. 벌들도 당신 장미를 좋아하네요!
소풍 바구니|The Picnic Basket|Emma|garden|친구들과 소풍 바구니를 준비해요.|Packing a picnic basket with friends.
What should we put in the basket?|바구니에 뭘 넣을까요?|Let us bring sandwiches and fruit.|샌드위치랑 과일을 가져가요.
Does anyone not eat meat?|고기 안 먹는 사람 있어요?|Olivia does not eat meat.|Olivia는 고기를 안 먹어요.
Then how about egg sandwiches?|그럼 달걀 샌드위치는 어때요?|That sounds perfect.|아주 좋아요.
What else makes a picnic special?|소풍을 특별하게 하는 게 또 뭐가 있을까요?|Good music and a big blanket.|좋은 음악이랑 큰 담요요.
=You think of everything. Let us go before the sun gets hot!|빈틈이 없네요. 햇볕이 뜨거워지기 전에 가요!
먹구름|Dark Clouds|Olivia|garden|소풍 중에 하늘이 어두워졌어요.|The sky turns dark during the picnic.
Look at those clouds! What should we do?|저 구름 좀 봐요! 어떻게 하죠?|We should pack up quickly.|빨리 정리해야겠어요.
Where can we go to stay dry?|비를 피하려면 어디로 갈까요?|We can go to my place.|우리 집으로 가면 돼요.
Are you sure? There are six of us.|정말요? 우리 여섯 명인데요.|Yes, it is small, but everyone is welcome.|네, 작지만 모두 환영이에요.
We still have all this food. What can we do with it?|음식이 그대로 남았어요. 어떻게 할까요?|Let us have an indoor picnic.|실내 소풍을 해요.
=An indoor picnic! This is even better than the plan.|실내 소풍이라니! 계획보다 더 좋은데요.
작은 다툼|A Small Argument|Emma|cafe|Emma와 Olivia가 다퉜어요. 이야기를 들어 줘요.|Emma and Olivia had a fight. You listen.
I am so upset with Olivia. Can I talk to you?|Olivia 때문에 너무 속상해요. 얘기 좀 해도 돼요?|Of course. What happened?|물론이죠. 무슨 일이에요?
She forgot our meeting again. Would you be angry?|또 약속을 잊었어요. 당신이라면 화나겠어요?|Maybe, but I would talk to her first.|아마도요. 하지만 먼저 이야기해 볼 거예요.
What should I say to her?|뭐라고 말해야 할까요?|Tell her how you feel.|기분이 어땠는지 말해 줘요.
What if she gets angry, too?|Olivia도 화내면 어떡하죠?|Listen to her and stay calm.|이야기를 듣고 차분히 있어요.
=You are a good listener. I will call her right now.|정말 잘 들어 주네요. 지금 바로 전화할게요.
화해의 케이크|The Sorry Cake|Olivia|cafe|Olivia가 사과할 방법을 물어요.|Olivia asks how to say sorry.
I feel terrible. How can I say sorry to Emma?|마음이 너무 안 좋아요. Emma에게 어떻게 사과하죠?|You could bake her a cake.|케이크를 구워 주면 어때요?
I am a bad baker! Will you help me?|저 빵 진짜 못 구워요! 도와줄래요?|Sure. Let us do it together.|그럼요. 같이 해요.
Is this enough sugar?|설탕 이 정도면 됐어요?|No, we need a little more.|아니요, 조금 더 필요해요.
What should I write on top?|위에 뭐라고 쓸까요?|Write, sorry, my dear friend.|미안해, 소중한 친구야, 라고 써요.
=She laughed and hugged me! Thank you for bringing us back together.|Emma가 웃으면서 안아 줬어요! 우리를 화해시켜 줘서 고마워요.
사진 수업|The Photo Lesson|Olivia|garden|Olivia에게 사진 찍는 법을 배워요.|Olivia teaches you photography.
Hold the camera like this. What do you want to shoot?|카메라를 이렇게 잡아요. 뭘 찍고 싶어요?|I want to take a picture of the roses.|장미 사진을 찍고 싶어요.
Look at the light. Is it better here or there?|빛을 봐요. 여기가 나을까요, 저기가 나을까요?|It is better over there.|저쪽이 더 좋아요.
Beautiful! What do you see in this picture?|아름다워요! 이 사진에서 뭐가 보여요?|I see a quiet and peaceful morning.|조용하고 평화로운 아침이 보여요.
Would you like to show it at our town exhibition?|동네 전시회에 내 볼래요?|Do you think it is good enough?|그 정도로 괜찮을까요?
=It is more than good enough. Trust your eyes!|충분하고도 남아요. 당신의 눈을 믿어요!
전시회의 밤|The Exhibition|Elizabeth|garden|내 사진이 동네 전시회에 걸렸어요.|Your photo hangs in the town exhibition.
Good evening. Did you take this photograph?|안녕하세요. 이 사진을 찍으셨나요?|Yes, I took it last week.|네, 지난주에 찍었어요.
It reminds me of my childhood garden. Why did you choose roses?|어릴 적 우리 정원이 생각나네요. 왜 장미를 골랐나요?|Because they remind me of my mother.|어머니가 떠오르거든요.
How lovely. Would you sell it to me?|사랑스럽네요. 제게 파시겠어요?|I would like to give it to you.|그냥 드리고 싶어요.
You are generous. Do we know each other?|마음이 넓군요. 우리 아는 사이던가요?|We met at the vintage shop.|빈티지 가게에서 만났어요.
=Ah, the green dress! Come to my garden party next month.|아, 초록 드레스! 다음 달 내 정원 파티에 와요.
정원 파티의 규칙|Garden Party Rules|Elizabeth|garden|Elizabeth의 정원 파티에 도착했어요.|You arrive at Elizabeth's garden party.
Welcome, my dear! Did you find the house easily?|어서 와요! 집은 쉽게 찾았어요?|Yes, your directions were very clear.|네, 알려 주신 길이 아주 정확했어요.
You are wearing the green dress! How does it feel?|초록 드레스를 입었네요! 어때요?|I finally feel like myself.|드디어 저다운 기분이에요.
Do not be shy. Who would you like to meet first?|수줍어하지 말아요. 누굴 먼저 만나고 싶어요?|I would like to meet the painter.|화가분을 만나고 싶어요.
What will you say to start a conversation?|대화를 어떻게 시작할래요?|I will ask about his latest painting.|최근 그림에 대해 물어볼래요.
=Clever girl. A good question opens every door.|영리하군요. 좋은 질문은 모든 문을 열지요.
첫 수확|The First Harvest|Olivia|garden|정성껏 키운 토마토가 빨갛게 익었어요.|The tomatoes you grew have turned red.
Look how red they are! How many did we get?|정말 빨갛죠! 몇 개나 땄어요?|We have more than twenty.|스무 개가 넘어요.
That is a lot! Who should we share them with?|많네요! 누구랑 나눠 먹을까요?|Let us share them with the neighbors.|이웃들과 나눠요.
What was the hardest part for you?|뭐가 제일 힘들었어요?|Waiting was the hardest part.|기다리는 게 제일 힘들었어요.
And what did the garden teach you?|그럼 정원이 뭘 가르쳐 줬어요?|Good things take time.|좋은 일에는 시간이 걸린다는 거요.
=They do. And I have a feeling something good is coming for you.|맞아요. 그리고 당신에게 좋은 일이 올 것 같은 예감이 들어요.
@하늘을 나는 꿈|Up in the Air
첫 여권|My First Passport|Daniel|palace|여행사 창구에서 첫 해외여행을 상담해요.|You plan your first trip abroad.
Good to see you again! Where are you dreaming of going?|다시 뵙네요! 어디로 떠나고 싶으세요?|I have always wanted to visit Paris.|늘 파리에 가 보고 싶었어요.
Wonderful. When would you like to travel?|멋져요. 언제 떠나고 싶으세요?|In spring, when the flowers bloom.|꽃이 피는 봄에요.
Will you travel alone or with someone?|혼자 가세요, 누구와 함께 가세요?|I will travel alone this time.|이번엔 혼자 갈 거예요.
How brave! Is there anything that worries you?|용감하시네요! 걱정되는 점이 있으세요?|I worry about my English.|영어가 걱정돼요.
=You just planned a whole trip in English. You are ready.|방금 영어로 여행을 다 계획하셨잖아요. 준비되셨어요.
공항의 아침|Morning at the Airport|James|airport|비행기를 타러 공항에 왔어요.|You arrive at the airport for your flight.
Good morning. May I see your ticket and passport?|좋은 아침입니다. 항공권과 여권을 보여 주시겠어요?|Here you are.|여기 있습니다.
How many bags are you checking in?|짐은 몇 개 부치시나요?|Just one suitcase.|여행 가방 하나요.
Would you like a window seat or an aisle seat?|창가석과 통로석 중 어느 쪽이 좋으세요?|A window seat, please.|창가석으로 부탁해요.
Your bag is two kilos too heavy. What would you like to do?|짐이 2킬로 초과되었어요. 어떻게 하시겠어요?|I will take out some books.|책을 좀 뺄게요.
=Perfect. Gate twelve, boarding at nine. Have a good flight!|좋습니다. 12번 게이트, 9시 탑승입니다. 즐거운 비행 되세요!
구름 위의 대화|Talking Above the Clouds|Victoria|airport|옆자리 승객이 말을 걸어요.|The passenger next to you starts talking.
Is this your first time flying to Paris?|파리행은 처음이세요?|Yes, and I am very excited.|네, 정말 설레요.
I go there twice a year for work. What do you do?|저는 일 때문에 1년에 두 번 가요. 무슨 일을 하세요?|I am starting a new life, one day at a time.|하루하루 새 인생을 시작하는 중이에요.
I like that answer. What is the first thing you will see?|그 대답 마음에 드네요. 제일 먼저 뭘 볼 거예요?|I want to see the Eiffel Tower at night.|밤의 에펠탑을 보고 싶어요.
Here is my card. Will you call me if you need help?|제 명함이에요. 도움이 필요하면 전화하실래요?|Thank you. I will keep it with me.|감사해요. 잘 갖고 있을게요.
=I am Victoria. Something tells me we will meet again.|저는 Victoria예요. 우리 또 만날 것 같네요.
사라진 가방|The Missing Suitcase|Daniel|airport|도착했는데 내 가방만 나오지 않아요.|You land, but your suitcase does not appear.
You look worried. How can I help you?|걱정이 있어 보이시네요. 무엇을 도와드릴까요?|My suitcase did not arrive.|제 가방이 안 나왔어요.
I am sorry to hear that. What does it look like?|안타깝네요. 어떻게 생겼나요?|It is a small red suitcase.|작은 빨간 가방이에요.
Is there anything important inside?|안에 중요한 게 있나요?|My medicine and some clothes.|약이랑 옷이 좀 있어요.
Where can we send it when we find it?|찾으면 어디로 보내 드릴까요?|Please send it to my hotel.|제 호텔로 보내 주세요.
=We found it on the next flight. It will arrive tonight.|다음 비행기에서 찾았습니다. 오늘 밤 도착할 거예요.
에펠탑 아래서|Under the Tower|Olivia|paris|에펠탑 앞에서 뜻밖에 Olivia를 만났어요.|You unexpectedly meet Olivia by the tower.
No way! Is that really you? What are you doing here?|말도 안 돼! 정말 당신이에요? 여기서 뭐 해요?|I am on vacation! What about you?|휴가 왔어요! 당신은요?
I am here to take photos. How is Paris so far?|사진 찍으러 왔어요. 파리 어때요?|It is more beautiful than I imagined.|상상했던 것보다 더 아름다워요.
Have you tried the onion soup yet?|양파 수프는 먹어 봤어요?|Not yet. Is it good?|아직이요. 맛있어요?
It is the best! Shall we have dinner together?|최고예요! 같이 저녁 먹을까요?|Yes, I would love to.|네, 정말 좋아요.
=Seven o'clock, by the river. I know the perfect table.|7시, 강가에서요. 딱 좋은 자리를 알아요.
잘못 나온 요리|The Wrong Dish|Daniel|cafe|파리 식당에서 주문하지 않은 음식이 나왔어요.|A Paris waiter brings the wrong dish.
Here is your fish, madam. Is everything all right?|주문하신 생선입니다. 괜찮으신가요?|Excuse me, I ordered the onion soup.|실례지만 저는 양파 수프를 주문했어요.
My apologies! Would you like to keep the fish as well?|죄송합니다! 생선도 그대로 두시겠어요?|No, thank you. Just the soup, please.|아니요, 수프만 주세요.
It will take ten minutes. Is that okay?|10분 정도 걸리는데 괜찮으시겠어요?|That is fine. I am not in a hurry.|괜찮아요. 급하지 않아요.
Thank you for waiting. How is the soup?|기다려 주셔서 감사합니다. 수프는 어떠세요?|It is wonderful. It was worth the wait.|훌륭해요. 기다린 보람이 있네요.
=Dessert is our gift tonight. Bon appétit!|오늘 디저트는 저희 선물입니다. 맛있게 드세요!
미술관의 질문|A Question at the Museum|Charlotte|palace|그림 앞에서 조용한 여성이 말을 걸어요.|A quiet woman speaks to you by a painting.
You have been looking at this painting for a long time. What do you see?|이 그림을 오래 보고 계시네요. 뭐가 보이세요?|I see a woman who is waiting.|기다리는 여인이 보여요.
Interesting. Who is she waiting for?|흥미롭네요. 누구를 기다리는 걸까요?|Maybe she is waiting for herself.|어쩌면 자기 자신을 기다리는지도 몰라요.
I have never heard that before. Do you paint?|그런 말은 처음 들어 봐요. 그림을 그리세요?|No, but I take photographs.|아니요, 하지만 사진을 찍어요.
What makes a picture great, do you think?|훌륭한 그림이나 사진은 무엇이 다를까요?|It makes you feel something.|뭔가를 느끼게 해요.
=Thank you. I am Charlotte. I hope our paths cross again.|고마워요. 저는 Charlotte예요. 다시 만나길 바라요.
길 잃은 밤|Lost at Night|James|paris|밤에 호텔로 가는 길을 잃었어요.|You lose your way back to the hotel.
Are you all right? You look lost.|괜찮으세요? 길을 잃으신 것 같아요.|Yes, I cannot find my hotel.|네, 호텔을 못 찾겠어요.
Do you remember the name of the street?|거리 이름을 기억하세요?|I think it starts with the letter R.|R로 시작했던 것 같아요.
Is there anything special near the hotel?|호텔 근처에 특별한 게 있나요?|There is a big church next to it.|바로 옆에 큰 교회가 있어요.
Ah, I know it! Shall I call you a taxi or show you the way?|아, 알아요! 택시를 불러 드릴까요, 길을 알려 드릴까요?|A taxi would be safer. Thank you.|택시가 더 안전하겠어요. 감사해요.
=Good thinking. Safe travels, and enjoy the rest of Paris.|현명하세요. 조심히 가시고 남은 파리 여행도 즐기세요.
엽서 한 장|One Postcard|Sophia|cafe|파리에서 Sophia에게 영상 전화를 걸었어요.|You video call Sophia from Paris.
It is you! How is my favorite traveler?|당신이군요! 내가 제일 좋아하는 여행자, 잘 지내요?|I am great! I miss your coffee.|아주 좋아요! 당신 커피가 그리워요.
Ha! What is the best thing you have eaten?|하하! 제일 맛있었던 건 뭐예요?|The bread here is unbelievable.|여기 빵은 믿을 수 없을 정도예요.
Have you been lonely at all?|외롭지는 않았어요?|Sometimes, but I met kind people.|가끔요, 하지만 친절한 사람들을 만났어요.
What will you bring home with you?|집에 뭘 가지고 올 거예요?|A postcard for you and many stories.|당신에게 줄 엽서와 많은 이야기요.
=I will put the postcard on the café wall. Come home safe!|엽서는 카페 벽에 붙일게요. 조심히 돌아와요!
돌아오는 길|The Way Home|Victoria|airport|돌아오는 비행기에서 Victoria를 다시 만났어요.|You meet Victoria again on the flight home.
I knew it! So, did Paris change you?|이럴 줄 알았어요! 그래서, 파리가 당신을 바꿨나요?|Yes, I am not afraid of being alone now.|네, 이제 혼자인 게 두렵지 않아요.
That is worth more than any souvenir. What is next for you?|어떤 기념품보다 값지네요. 다음 계획은요?|I want to start something of my own.|저만의 무언가를 시작하고 싶어요.
A business? What kind?|사업이요? 어떤 거요?|Maybe a small shop with photos and flowers.|사진과 꽃이 있는 작은 가게요.
I like it. What do you need the most right now?|마음에 들어요. 지금 가장 필요한 게 뭐죠?|I need some good advice.|좋은 조언이 필요해요.
=Then come to my office on Monday. Bring your photos.|그럼 월요일에 제 사무실로 와요. 사진을 가져오고요.
@나의 작은 가게|My Little Shop
첫 회의|The First Meeting|Victoria|palace|Victoria의 사무실에서 사업 계획을 이야기해요.|You share your plan at Victoria's office.
You are right on time. Tell me, what will you sell?|시간 맞춰 왔네요. 자, 무엇을 팔 건가요?|I will sell photo cards and fresh flowers.|사진 카드와 싱싱한 꽃을 팔 거예요.
Who are your customers?|고객은 누구죠?|People who want to send a warm message.|따뜻한 마음을 전하고 싶은 사람들이요.
Why would they choose you and not a big store?|왜 큰 가게가 아니라 당신을 선택할까요?|Because every card has a real story.|카드마다 진짜 이야기가 있으니까요.
How much money do you need to begin?|시작하려면 돈이 얼마나 필요한가요?|About five thousand dollars.|5천 달러 정도요.
=Small, clear and honest. I like your plan. Keep going.|작고 분명하고 솔직하네요. 계획이 마음에 들어요. 계속해 봐요.
은행가의 조언|Advice from a Banker|James|golf|James가 골프장에서 조언을 해 줘요.|James gives you advice on the golf course.
So you want to open a shop. Have you made a budget?|가게를 열고 싶으시군요. 예산은 짜 보셨어요?|Yes, but I am not sure about the rent.|네, 그런데 임대료가 잘 모르겠어요.
What is your biggest cost each month?|매달 가장 큰 비용은 뭔가요?|The rent is the biggest cost.|임대료가 가장 커요.
What could you do to spend less?|비용을 줄이려면 어떻게 할 수 있을까요?|I could share the space with someone.|누군가와 공간을 나눠 쓸 수 있어요.
Smart. Do you know anyone with extra room?|똑똑하네요. 공간이 남는 분을 아세요?|My friend has a café with an empty corner.|제 친구 카페에 빈 구석이 있어요.
=There you go. The best deals begin with friends and a clear agreement.|바로 그거예요. 좋은 거래는 친구와 분명한 약속에서 시작되죠.
카페의 빈 구석|The Empty Corner|Sophia|cafe|Sophia에게 공간을 나눠 쓰자고 제안해요.|You ask Sophia to share her space.
You look serious today. What is on your mind?|오늘 진지해 보여요. 무슨 생각 해요?|I have an idea and a question for you.|생각이 하나 있는데 물어볼 게 있어요.
I am all ears. What is it?|잘 들을게요. 뭔데요?|Could I open a small shop in that corner?|저 구석에 작은 가게를 열어도 될까요?
Here? How would it help my café?|여기에요? 제 카페엔 어떤 도움이 될까요?|Flowers would bring more customers in.|꽃이 손님을 더 불러올 거예요.
True! What would be fair for both of us?|맞아요! 우리 둘 다에게 공평하려면요?|I can pay you ten percent of my sales.|매출의 10퍼센트를 드릴 수 있어요.
=Deal! I have been waiting for someone to love that corner.|좋아요! 그 구석을 사랑해 줄 사람을 기다렸어요.
가게 이름 짓기|Naming the Shop|Emma|cafe|친구들과 가게 이름을 정해요.|Friends help you name the shop.
A shop needs a good name! Do you have any ideas?|가게엔 좋은 이름이 필요해요! 생각한 거 있어요?|I like the name Rose Letter.|로즈 레터라는 이름이 좋아요.
Pretty! What does it mean to you?|예뻐요! 어떤 의미예요?|It means sending love with words.|글로 사랑을 보낸다는 뜻이에요.
What colors should the sign have?|간판은 무슨 색이 좋을까요?|Cream and dark green, with a little gold.|크림색과 진초록에 금색을 살짝이요.
When is the big opening day?|개업일은 언제예요?|It is on the first Saturday of May.|5월 첫째 토요일이에요.
=I will make the sign myself. Consider it my opening gift!|간판은 제가 직접 만들게요. 개업 선물이에요!
개업 첫날|Opening Day|Olivia|cafe|로즈 레터의 문을 여는 날이에요.|The day Rose Letter opens its doors.
There is a line outside! Are you ready?|밖에 줄이 섰어요! 준비됐어요?|I am nervous, but let us open the door.|떨리지만 문을 열어요.
Your first customer wants a card for her son. What do you suggest?|첫 손님이 아들에게 줄 카드를 찾아요. 뭘 추천할래요?|I suggest this one with the blue sky.|푸른 하늘이 있는 이걸 추천해요.
She loves it! What did you say to her?|정말 좋아하시네요! 뭐라고 했어요?|I said your son is lucky to have you.|아드님은 당신이 있어 행운이라고요.
We sold everything! How do you feel?|다 팔렸어요! 기분이 어때요?|I am tired but so happy.|피곤하지만 정말 행복해요.
=Remember this day. You made it with your own hands.|오늘을 기억해요. 당신 손으로 해낸 거예요.
화난 손님|The Angry Customer|James|cafe|꽃이 시들었다며 손님이 찾아왔어요.|A customer returns with faded flowers.
I bought these yesterday, and look at them! What will you do?|어제 샀는데 이것 좀 보세요! 어떻게 하실 거죠?|I am very sorry. Let me replace them.|정말 죄송합니다. 바꿔 드릴게요.
How do I know the new ones will last?|새것은 오래간다고 어떻게 믿죠?|These came in this morning.|오늘 아침에 들어온 꽃이에요.
Hmm. Is there a way to keep them fresh longer?|흠. 더 오래 싱싱하게 할 방법이 있나요?|Change the water every day.|물을 매일 갈아 주세요.
Nobody told me that. Will you write it down for me?|아무도 안 알려 줬어요. 적어 주시겠어요?|Of course. I will put a note in every bag.|물론이죠. 모든 봉투에 쪽지를 넣을게요.
=You turned a bad day into a good one. I will be back.|나쁜 하루를 좋은 하루로 바꿔 주셨네요. 또 올게요.
바쁜 주말|A Busy Weekend|Sophia|cafe|주문이 밀려 잠도 못 잤어요.|Orders pile up, and you have not slept.
You look exhausted. How many hours did you sleep?|너무 지쳐 보여요. 몇 시간 잤어요?|Only three hours. I have too many orders.|세 시간밖에요. 주문이 너무 많아요.
You cannot do it all alone. What can I take over?|혼자 다 할 수는 없어요. 제가 뭘 맡을까요?|Could you wrap the flowers for me?|꽃 포장 좀 해 주시겠어요?
Done. When was the last time you rested?|했어요. 마지막으로 쉰 게 언제예요?|I do not remember.|기억이 안 나요.
What would happen if you closed for one day?|하루만 닫으면 어떻게 될까요?|Nothing terrible, I guess.|별일은 없겠죠.
=Exactly. Tomorrow we close, and I will make you breakfast.|바로 그거예요. 내일은 쉬고 제가 아침을 차려 줄게요.
큰 주문|The Big Order|Daniel|palace|그랜드 호텔에서 큰 주문을 제안했어요.|The Grand Hotel offers a big order.
We would like your cards in every room. Can you make five hundred?|모든 객실에 당신의 카드를 두고 싶어요. 500장 가능할까요?|Yes, if I have three weeks.|네, 3주만 주시면요.
We need them in two weeks. Is that possible?|2주 안에 필요해요. 가능할까요?|I can deliver half first and the rest later.|절반을 먼저, 나머지를 나중에 드릴 수 있어요.
That works. What price did you have in mind?|좋습니다. 가격은 얼마로 생각하세요?|Two dollars for each card.|장당 2달러예요.
Could you give us a small discount?|조금 할인해 주실 수 있나요?|I can offer five percent for a big order.|대량 주문이니 5퍼센트 가능해요.
=A fair answer. I will send the contract this afternoon.|공정한 답이네요. 오후에 계약서를 보내 드리죠.
첫 직원|My First Employee|Emma|cafe|함께 일할 사람을 면접해요.|You interview someone to work with you.
Hello, I am here about the job. Should I sit here?|안녕하세요, 일자리 때문에 왔어요. 여기 앉으면 될까요?|Yes, please. Tell me about yourself.|네, 앉으세요. 자기소개 부탁해요.
I love flowers, but I have no experience. Is that a problem?|꽃을 좋아하지만 경험이 없어요. 문제가 될까요?|No, I can teach you everything.|아니요, 제가 다 가르쳐 드릴게요.
Thank you! What is most important in this job?|감사해요! 이 일에서 가장 중요한 건 뭔가요?|Being kind to every customer.|모든 손님에게 친절한 거요.
When could I start?|언제부터 일할 수 있을까요?|Can you start next Monday?|다음 월요일부터 할 수 있어요?
=I will be here at nine! Thank you for giving me a chance.|9시에 올게요! 기회를 주셔서 감사해요.
작은 성공|A Small Success|Victoria|golf|일 년 뒤, Victoria와 성과를 돌아봐요.|A year later, you look back with Victoria.
One year already! What are you most proud of?|벌써 1년이네요! 뭐가 제일 자랑스러워요?|I helped people share their feelings.|사람들이 마음을 나누도록 도왔어요.
And your biggest mistake?|그럼 가장 큰 실수는요?|I tried to do everything by myself.|모든 걸 혼자 하려고 했어요.
What would you do differently?|다시 한다면 뭘 다르게 할 건가요?|I would ask for help sooner.|더 일찍 도움을 청할 거예요.
I am hosting a dinner at sea next month. Will you join us?|다음 달에 선상 만찬을 열어요. 함께할래요?|I would be delighted to come.|기꺼이 갈게요.
=Good. Bring that green dress. The sea suits it.|좋아요. 그 초록 드레스를 가져와요. 바다랑 잘 어울리니까.
@바다 위의 만찬|Dinner at Sea
배에 오르다|Coming Aboard|Daniel|cruise|거대한 크루즈에 처음 올랐어요.|You step onto the great ship.
Welcome aboard! May I take your bag?|승선을 환영합니다! 짐을 들어 드릴까요?|Yes, thank you. It is a little heavy.|네, 감사해요. 조금 무거워요.
Your cabin has a balcony. Do you get seasick?|객실에 발코니가 있어요. 뱃멀미 하세요?|I hope not. This is my first cruise.|안 하길 바라요. 크루즈는 처음이에요.
Dinner is at seven. Do you have any food allergies?|저녁은 7시예요. 음식 알레르기가 있으신가요?|No, I can eat everything.|아니요, 다 먹을 수 있어요.
Would you like a tour of the ship first?|먼저 배를 둘러보시겠어요?|Yes, I would love to see the deck.|네, 갑판을 보고 싶어요.
=Right this way. The sunset is waiting for you.|이쪽입니다. 석양이 기다리고 있어요.
갑판의 노인|The Man on the Deck|James|cruise|갑판에서 바다를 보던 James를 만나요.|You find James watching the sea.
What a small world! Do you like the sea?|세상 참 좁네요! 바다 좋아하세요?|Yes, it makes my problems feel small.|네, 고민이 작게 느껴져요.
I proposed to my wife on a ship like this. Can you guess what she said?|이런 배에서 아내에게 청혼했죠. 뭐라고 했을까요?|I think she said yes right away.|바로 좋다고 하셨을 것 같아요.
She said, ask me again when I am not seasick! Funny, right?|뱃멀미 안 할 때 다시 물어보라더군요! 재밌죠?|That is hilarious. What did you do?|정말 웃기네요. 그래서 어떻게 하셨어요?
I waited three days. Would you wait for something important?|사흘을 기다렸어요. 소중한 일이라면 기다리시겠어요?|Yes, if it is truly worth it.|네, 정말 가치가 있다면요.
=It was worth forty happy years. Never rush the good things.|행복한 40년의 가치가 있었죠. 좋은 일은 서두르지 마세요.
자리 배치|The Seating Plan|Victoria|cruise|만찬 자리 배치를 도와요.|You help plan the seats for dinner.
Twelve guests and one long table. Who should sit together?|손님 열둘에 긴 테이블 하나. 누구를 함께 앉힐까요?|Let us put the painter next to the writer.|화가를 작가 옆에 앉혀요.
Why those two?|왜 그 두 사람이죠?|They both love telling stories.|둘 다 이야기하는 걸 좋아해요.
And the shy young musician?|그럼 수줍은 젊은 음악가는요?|She can sit beside me.|제 옆에 앉으면 돼요.
Two of them had an argument last year. What now?|그중 둘은 작년에 다퉜어요. 어쩌죠?|Let us keep them at opposite ends.|양쪽 끝에 떨어뜨려 놓아요.
=You have a gift for this. Tonight will be smooth sailing.|이런 일에 재능이 있네요. 오늘 밤은 순항이겠어요.
어색한 침묵|The Awkward Silence|Elizabeth|cruise|만찬이 시작됐지만 모두 조용해요.|Dinner starts, but everyone is quiet.
Oh my, it is quiet. Could you start a conversation?|이런, 조용하네요. 대화를 시작해 줄래요?|What was your best meal ever, everyone?|여러분, 지금까지 최고의 식사는 뭐였나요?
Lovely question! What is your own answer?|좋은 질문이에요! 당신의 대답은요?|My mother's soup on a cold day.|추운 날 어머니가 끓여 주신 수프요.
Now everyone is talking. How did you do that?|이제 다들 이야기하네요. 어떻게 한 거예요?|People love to share their memories.|사람들은 추억 나누는 걸 좋아하니까요.
And how do you bring in a guest who says nothing?|아무 말 없는 손님은 어떻게 끌어들이죠?|I ask an easy question and smile.|쉬운 질문을 하고 웃어요.
=You learned that from life, not from a book. Well done.|책이 아니라 인생에서 배운 거군요. 훌륭해요.
폭풍의 밤|The Stormy Night|Daniel|cruise|밤사이 폭풍이 와서 배가 흔들려요.|A storm rocks the ship at night.
Please stay calm, everyone. Are you feeling all right?|모두 침착하세요. 괜찮으세요?|I am okay, but that lady looks scared.|저는 괜찮은데 저 부인이 무서워 보여요.
Could you sit with her for a moment?|잠시 함께 앉아 계셔 주시겠어요?|Yes, I will hold her hand.|네, 손을 잡아 드릴게요.
What can we tell the guests to help them relax?|손님들을 안심시키려면 뭐라고 할까요?|Tell them the storm will pass soon.|폭풍은 곧 지나간다고요.
The lights may go out. Any ideas?|불이 꺼질지도 몰라요. 좋은 생각 있으세요?|We could sing together in the dark.|어둠 속에서 같이 노래해요.
=Listen, they are all singing! You have a brave heart.|들어 보세요, 모두 노래하고 있어요! 용감한 마음을 지니셨네요.
고요한 아침|The Calm Morning|Victoria|cruise|폭풍이 지나간 아침, 갑판에서 커피를 마셔요.|Coffee on deck after the storm.
Everyone is talking about you. Did you sleep at all?|다들 당신 이야기뿐이에요. 좀 잤어요?|Not much, but the sunrise was worth it.|많이는 아니지만 일출을 볼 가치가 있었어요.
Were you afraid last night?|어젯밤 무서웠어요?|Yes, but I did not want to show it.|네, 하지만 티 내고 싶지 않았어요.
That is what leaders do. Do you see yourself as a leader?|리더가 하는 일이죠. 자신을 리더라고 생각해요?|Not yet, but I am learning.|아직은요, 하지만 배우는 중이에요.
I need a partner for a new project. Are you interested?|새 프로젝트에 파트너가 필요해요. 관심 있어요?|I am. What is it about?|있어요. 어떤 거죠?
=A charity for women who want to begin again. Like you did.|다시 시작하려는 여성들을 위한 자선 사업이에요. 당신처럼요.
항구의 시장|The Harbor Market|Olivia|santorini|배가 섬에 들러 항구 시장을 구경해요.|The ship stops at an island market.
Look at these blue plates! How much do you think they are?|이 파란 접시들 좀 봐요! 얼마일까요?|Maybe thirty dollars each.|하나에 30달러 정도요.
He says forty. Should we bargain?|40이래요. 흥정해 볼까요?|Let us ask for two at sixty.|두 개에 60달러로 해 달라고 해요.
He said yes! You are good at this. Who taught you?|된대요! 정말 잘하네요. 누가 가르쳐 줬어요?|I learned it from running my shop.|가게를 하면서 배웠어요.
What will you put on your plate?|그 접시엔 뭘 담을 거예요?|Cookies for my neighbors.|이웃들에게 줄 쿠키요.
=Save one for me! I will take a photo of the whole street.|제 것도 남겨 줘요! 거리 전체를 찍을게요.
통역사가 되다|The Accidental Interpreter|James|santorini|말이 통하지 않는 두 사람을 도와요.|You help two people understand each other.
These two cannot understand each other. Can you help?|두 분이 말이 안 통하네요. 도와주실 수 있어요?|I will try. What does she want?|해 볼게요. 무엇을 원하신대요?
She is looking for her grandson. What should we ask first?|손자를 찾고 계세요. 뭐부터 물어볼까요?|What is he wearing?|뭘 입고 있나요?
A yellow shirt. Where might a boy go here?|노란 셔츠래요. 여기서 아이라면 어디로 갈까요?|He may be near the ice cream shop.|아이스크림 가게 근처일 수도 있어요.
There he is! What did you say to the boy?|저기 있네요! 아이에게 뭐라고 했어요?|I said your grandma is waiting for you.|할머니가 기다리신다고 했어요.
=Language is a bridge, and today you built one.|언어는 다리예요. 오늘 당신이 하나를 놓았네요.
마지막 만찬 연설|A Toast at Sea|Elizabeth|cruise|마지막 밤, 건배사를 부탁받았어요.|On the last night, you are asked to give a toast.
Everyone wants you to give the toast. Will you do it?|모두 당신의 건배사를 원해요. 해 줄래요?|I will, but please stand next to me.|할게요, 대신 옆에 서 주세요.
Of course. How will you begin?|그럼요. 어떻게 시작할 건가요?|Good evening, my dear friends.|안녕하세요, 사랑하는 친구 여러분.
And what did this trip teach you?|이 여행은 무엇을 가르쳐 줬나요?|We are stronger when we stand together.|함께 설 때 우리는 더 강하다는 거요.
How will you finish?|마무리는요?|To calm seas and good friends!|잔잔한 바다와 좋은 친구들을 위하여!
=To calm seas and good friends! Not a dry eye in the room.|잔잔한 바다와 좋은 친구들을 위하여! 모두 눈시울을 붉혔네요.
육지로|Back on Land|Victoria|cruise|항해를 마치고 파트너 제안에 답해요.|The voyage ends, and you give your answer.
So, have you thought about my offer?|그래서, 제안은 생각해 봤어요?|Yes, I want to be your partner.|네, 파트너가 되고 싶어요.
I am glad. What should our first step be?|기뻐요. 첫걸음은 뭐가 좋을까요?|We should listen to the women first.|먼저 여성들의 이야기를 들어야 해요.
And who would take care of your shop?|그럼 가게는 누가 돌보죠?|My employee is ready to lead it.|제 직원이 이끌 준비가 됐어요.
It will be hard work. Are you sure?|힘든 일이 될 거예요. 정말 괜찮아요?|I am sure. This is why I came so far.|확실해요. 이걸 위해 여기까지 왔으니까요.
=Then welcome, partner. The real voyage starts now.|그럼 환영해요, 파트너. 진짜 항해는 지금부터예요.
@사교계의 문|The Doors of Society
초대장의 금박|The Golden Invitation|Elizabeth|garden|Elizabeth가 사교 모임에 초대했어요.|Elizabeth invites you to her social circle.
Did my letter reach you?|내 편지 받았나요?|Yes, the handwriting was beautiful.|네, 글씨가 정말 아름다웠어요.
People will ask about your background. Does that worry you?|사람들이 배경을 물을 거예요. 걱정되나요?|No, I am proud of where I started.|아니요, 제 시작이 자랑스러워요.
Good. What will you say if someone is rude?|좋아요. 누가 무례하게 굴면 뭐라고 할래요?|I will smile and change the subject.|웃으면서 화제를 바꿀 거예요.
And if someone asks what you do?|무슨 일을 하느냐고 물으면요?|I help people start again.|사람들이 다시 시작하도록 도와요.
=Say it just like that, and you will own the room.|꼭 그렇게 말해요. 그 자리의 주인공이 될 거예요.
차가운 첫인상|A Cold Welcome|Charlotte|palace|모임에서 미술관의 그 여성을 다시 만나요.|You meet the woman from the museum again.
I remember you. The woman who was waiting for herself, yes?|기억나요. 자기 자신을 기다리는 여인, 맞죠?|Yes! What a lovely memory you have.|네! 기억력이 좋으시네요.
Did she ever arrive?|그 여인은 결국 도착했나요?|I think she is very close now.|이제 아주 가까이 온 것 같아요.
Some people here seem unfriendly. Have you noticed?|여기 몇몇은 쌀쌀맞아 보이죠. 느끼셨나요?|Yes, but maybe they are just shy.|네, 하지만 그냥 수줍은 걸지도 몰라요.
You are kinder than most. How do you stay that way?|대부분보다 친절하시네요. 비결이 뭔가요?|I remember how it feels to be new.|처음 온 사람의 기분을 기억하거든요.
=Stay close to me tonight. I would like to hear more.|오늘 밤 제 곁에 계세요. 더 듣고 싶어요.
소문|The Rumor|Emma|cafe|나에 대한 이상한 소문이 돌아요.|A strange rumor about you is going around.
Have you heard what people are saying about you?|사람들이 당신에 대해 뭐라는지 들었어요?|No, what are they saying?|아니요, 뭐라고 하는데요?
They say you only want money. Does it hurt?|돈만 바란다고요. 속상하죠?|It hurts, but it is not true.|속상하지만 사실이 아니에요.
Will you say something to them?|그 사람들에게 뭐라고 할 거예요?|I would rather show them with my actions.|행동으로 보여 주는 게 낫겠어요.
What can your friends do for you?|친구들이 뭘 해 주면 좋을까요?|Just stay by my side.|그냥 제 곁에 있어 주세요.
=Always. True friends do not believe rumors.|언제나요. 진짜 친구는 소문을 믿지 않아요.
진심의 편지|An Honest Letter|Elizabeth|room|소문을 낸 사람에게 편지를 쓰기로 했어요.|You decide to write to the person behind the rumor.
You are writing by hand. Who is it for?|손으로 쓰고 있군요. 누구에게요?|It is for the woman who started the rumor.|소문을 낸 그분에게요.
Brave. Are you angry in the letter?|용감하네요. 편지에 화를 냈나요?|No, I invited her to tea.|아니요, 차를 마시자고 초대했어요.
Why would you be so kind to her?|왜 그렇게 친절하게 대하죠?|She may be lonely, too.|그분도 외로울지 모르니까요.
What is the last line?|마지막 줄은 뭐라고 썼어요?|I hope we can begin again.|다시 시작할 수 있기를 바라요.
=Nobody has written like that in years. Send it.|그런 편지는 오랜만이에요. 보내요.
차 한 잔의 화해|Peace over Tea|Victoria|garden|소문을 냈던 사람이 차 모임에 왔어요.|The woman behind the rumor comes to tea.
She actually came. What will you say first?|정말 왔네요. 먼저 뭐라고 할 거예요?|Thank you for coming today.|오늘 와 주셔서 감사해요.
She says she is sorry. How do you answer?|미안하대요. 어떻게 답할래요?|I understand. Let us move forward.|이해해요. 앞으로 나아가요.
She wants to help our charity. Do you trust her?|우리 자선 사업을 돕고 싶대요. 믿어요?|I want to give her a chance.|기회를 주고 싶어요.
You surprise me. Where does your patience come from?|놀라워요. 그 인내심은 어디서 나오죠?|From my garden and my friends.|정원과 친구들에게서요.
=We lost an enemy and gained a partner. Well played.|적을 잃고 동료를 얻었네요. 멋졌어요.
춤을 배우다|Learning to Dance|Daniel|palace|무도회를 앞두고 왈츠를 배워요.|You learn the waltz before the ball.
Have you ever danced a waltz?|왈츠를 춰 본 적 있으세요?|Never. Please go slowly.|한 번도요. 천천히 해 주세요.
One, two, three. Oh, did I step on your foot?|하나, 둘, 셋. 앗, 제가 발을 밟았나요?|No, I stepped on yours. Sorry!|아니요, 제가 밟았어요. 죄송해요!
No harm done! Is the music too fast?|괜찮아요! 음악이 너무 빠른가요?|A little. Can we try it again?|조금요. 다시 해 볼까요?
Much better! What is the secret?|훨씬 좋아요! 비결이 뭐죠?|I stopped looking at my feet.|발을 그만 쳐다봤어요.
=That is true for dancing and for life. You are ready.|춤도 인생도 그렇죠. 준비되셨어요.
무도회의 밤|The Night of the Ball|Charlotte|palace|드디어 무도회가 열렸어요.|The night of the ball arrives.
You look radiant. Are you enjoying the evening?|눈부시네요. 즐거운 저녁 보내고 계세요?|Yes, it feels like a dream.|네, 꿈만 같아요.
I must tell you something. Can you keep a secret?|드릴 말씀이 있어요. 비밀 지켜 주실 수 있나요?|Yes, you can trust me.|네, 믿으셔도 돼요.
I am a princess. Does that change anything between us?|저는 공주예요. 우리 사이가 달라질까요?|Not at all. You are still my friend.|전혀요. 여전히 제 친구예요.
You do not know how rare that answer is. May I ask for your help?|그 대답이 얼마나 드문지 모르실 거예요. 도움을 청해도 될까요?|Of course. What can I do?|물론이죠. 뭘 하면 될까요?
=I want to hear the voices of ordinary people. Please teach me.|평범한 사람들의 목소리를 듣고 싶어요. 가르쳐 주세요.
공주의 평범한 하루|A Princess for a Day Off|Charlotte|cafe|Charlotte가 몰래 우리 동네에 놀러 왔어요.|Charlotte secretly visits your neighborhood.
I have never ordered my own coffee. What do I say?|커피를 직접 주문해 본 적이 없어요. 뭐라고 하죠?|Just say, a latte, please.|라테 주세요, 라고만 하면 돼요.
It worked! What do people do here on Sundays?|됐어요! 여기 사람들은 일요일에 뭘 해요?|They walk, talk and rest.|산책하고 이야기하고 쉬어요.
It sounds wonderful. Do you think I could live like this?|멋지네요. 저도 이렇게 살 수 있을까요?|Maybe not every day, but sometimes.|매일은 아니어도 가끔은요.
What should I remember about today?|오늘의 무엇을 기억하면 좋을까요?|Everyone wants to be listened to.|누구나 이야기를 들어 주길 원한다는 거요.
=I will carry that home with me. Thank you for a real Sunday.|그 말을 간직하고 돌아갈게요. 진짜 일요일을 선물해 줘서 고마워요.
들켜 버린 비밀|The Secret Is Out|Olivia|cafe|기자가 공주의 사진을 찍으려 해요.|A reporter wants a photo of the princess.
A reporter offered me money for her picture! What should I do?|기자가 사진값을 주겠대요! 어떻게 하죠?|Please do not sell it.|팔지 말아 주세요.
It is a lot of money. Would you be tempted?|큰돈이에요. 당신이라면 흔들릴까요?|Maybe, but trust is worth more.|그럴지도요. 하지만 신뢰가 더 값져요.
He is coming back at three. How can we get her out?|3시에 다시 온대요. 어떻게 빠져나가게 하죠?|She can wear my hat and use the back door.|제 모자를 쓰고 뒷문으로 나가면 돼요.
It worked! What do we tell the reporter?|성공했어요! 기자에겐 뭐라고 할까요?|Tell him we only sell coffee here.|여기선 커피만 판다고 해요.
=Ha! I deleted the photo. Some moments are not for sale.|하하! 사진은 지웠어요. 팔 수 없는 순간도 있죠.
믿음의 반지|The Ring of Trust|Elizabeth|garden|Elizabeth가 작은 상자를 건네요.|Elizabeth hands you a small box.
Open it. Do you know what this is?|열어 봐요. 이게 뭔지 알아요?|It is a ring. Is it yours?|반지네요. 부인 건가요?
It belongs to the head of our circle. Can you guess why I am giving it to you?|우리 모임을 이끄는 사람의 것이에요. 왜 당신에게 주는지 알겠어요?|I am not sure I deserve it.|제가 받을 자격이 있는지 모르겠어요.
You protected a friend when nobody was watching. Do you accept it?|아무도 안 볼 때 친구를 지켰잖아요. 받아 줄래요?|I accept it with all my heart.|온 마음으로 받을게요.
What will you do with our circle?|우리 모임을 어떻게 이끌고 싶어요?|I will open the doors to new people.|새로운 사람들에게 문을 열 거예요.
=At last, someone who understands. The doors are yours.|드디어 이해하는 사람이군요. 그 문은 이제 당신 거예요.
@파도와 약속|Waves and Promises
요트 위의 제안|A Proposal on the Yacht|Victoria|yacht|자선 사업의 후원자를 만나러 요트에 왔어요.|You meet donors on a yacht.
Three rich donors are here. Are you ready to speak?|부유한 후원자 셋이 왔어요. 말할 준비 됐어요?|Yes, I practiced all night.|네, 밤새 연습했어요.
They will ask for numbers. How many women can we help this year?|숫자를 물을 거예요. 올해 몇 명을 도울 수 있죠?|We can help two hundred women.|200명을 도울 수 있어요.
And what does each one need the most?|그들에게 가장 필요한 건요?|They need training and a little money.|교육과 약간의 자금이요.
Give me one sentence they will not forget.|잊지 못할 한 문장을 말해 봐요.|One small chance can change a whole family.|작은 기회 하나가 온 가족을 바꿀 수 있어요.
=That is the line. Say it, then let the sea do the rest.|바로 그거예요. 말하고 나서 나머지는 바다에 맡겨요.
의심 많은 후원자|The Doubtful Donor|James|yacht|후원자를 대신해 James가 날카롭게 물어요.|James asks the hard questions.
Forgive me, but many charities waste money. Why should we trust yours?|실례지만 많은 단체가 돈을 낭비해요. 왜 믿어야 하죠?|We will show you every dollar we spend.|쓰는 돈을 1달러까지 보여 드릴게요.
What if the women fail?|그 여성들이 실패하면요?|Then we help them try again.|그럼 다시 도전하도록 도울 거예요.
Can you tell me about one real person?|실제 한 사람의 이야기를 들려주시겠어요?|Anna opened a bakery after twenty years at home.|애나는 20년 만에 빵집을 열었어요.
What do you ask from us today?|오늘 저희에게 무엇을 바라시나요?|I ask for your trust for one year.|1년만 믿어 주세요.
=I came to say no. I am leaving as your first donor.|거절하러 왔는데, 첫 후원자가 되어 떠나네요.
애나의 빵집|Anna's Bakery|Sophia|cafe|첫 지원자 애나의 빵집을 도와요.|You help Anna, the first member.
Anna wants to quit. She sold only three loaves. What can we do?|애나가 그만두고 싶대요. 빵을 세 개밖에 못 팔았대요. 어쩌죠?|Let us visit her shop together.|같이 가게에 가 봐요.
Her bread is delicious. So what is the problem?|빵은 맛있는데 뭐가 문제일까요?|People do not know about her shop.|사람들이 가게를 몰라요.
How could we let people know?|어떻게 알릴 수 있을까요?|We can serve her bread at your café.|당신 카페에서 그 빵을 내면 돼요.
I love that! What should we tell Anna?|좋아요! 애나에게 뭐라고 할까요?|Do not give up. We believe in you.|포기하지 말아요. 우리가 믿어요.
=She sold out today! She is crying and laughing at the same time.|오늘 다 팔렸대요! 울면서 웃고 있어요.
방송 출연|On the Air|Emma|palace|TV 인터뷰를 하게 됐어요.|You give a television interview.
We are live in one minute! How do you feel?|1분 뒤 생방송이에요! 기분이 어때요?|My hands are shaking, but I am ready.|손이 떨리지만 준비됐어요.
Welcome! For our viewers, who are you?|환영합니다! 시청자들께 자기소개 부탁드려요.|I am a shop owner and a dreamer.|저는 가게 주인이자 꿈꾸는 사람이에요.
You started over in the middle of your life. Was it hard?|인생 한가운데서 새로 시작하셨죠. 힘들었나요?|Yes, but staying the same was harder.|네, 하지만 그대로 있는 게 더 힘들었어요.
What would you say to someone watching at home?|집에서 보고 계신 분께 한마디 한다면요?|It is never too late to begin.|시작하기에 늦은 때는 없어요.
=The phones are ringing off the hook! You were magnificent.|전화가 불나게 울려요! 정말 멋졌어요.
반으로 줄어든 예산|Half the Budget|Victoria|yacht|큰 후원자가 갑자기 빠졌어요.|A major donor suddenly leaves.
Bad news. We lost half of our money. What do we do?|나쁜 소식이에요. 자금 절반을 잃었어요. 어쩌죠?|Let us focus on the most urgent work.|가장 급한 일에 집중해요.
What can we stop for now?|당장 뭘 멈출 수 있을까요?|We can stop printing expensive books.|비싼 책자 인쇄를 멈출 수 있어요.
And what must we never cut?|그럼 절대 줄이면 안 되는 건요?|We must keep the classes for the women.|여성들을 위한 수업은 지켜야 해요.
Who could help us without money?|돈 없이 우리를 도울 수 있는 사람은요?|The women from last year could teach.|작년 수료생들이 가르칠 수 있어요.
=The students become the teachers. This is better than before.|학생이 선생님이 되는군요. 전보다 나아졌어요.
바다의 구조|Rescue at Sea|Daniel|yacht|바다에서 작은 배가 도움을 요청해요.|A small boat needs help at sea.
Look, that boat is waving at us! What do you see?|저기 배가 손을 흔들어요! 뭐가 보여요?|I see two people and a broken sail.|두 사람과 부러진 돛이 보여요.
I will call the coast guard. What should I tell them?|해양경찰에 전화할게요. 뭐라고 할까요?|Tell them two people need help near the island.|섬 근처에 두 사람이 도움이 필요하다고요.
We can reach them first. What do we need?|우리가 먼저 갈 수 있어요. 뭐가 필요하죠?|We need a rope and some blankets.|밧줄과 담요가 필요해요.
They are safe now! They are so cold. What can we do?|이제 안전해요! 많이 추워하네요. 뭘 해 줄까요?|Give them hot tea and dry clothes.|따뜻한 차와 마른 옷을 줘요.
=You were so quick. The captain says you saved them.|정말 빨랐어요. 선장님이 당신이 구했다고 하세요.
뜻밖의 기부|An Unexpected Gift|Charlotte|yacht|구조된 사람이 특별한 분이었어요.|One of the rescued people was someone special.
The man you saved is my brother. Did you know?|당신이 구한 사람은 제 오빠예요. 알고 있었나요?|No, I had no idea!|아니요, 전혀 몰랐어요!
My family wants to thank you. What would you like?|가족이 보답하고 싶어 해요. 무엇을 원하세요?|Nothing for me, but please help our charity.|저는 괜찮아요. 대신 저희 자선 사업을 도와주세요.
You could ask for anything. Why that?|무엇이든 바랄 수 있는데 왜 그거죠?|Because it will help more people.|더 많은 사람을 도울 테니까요.
My father would like to meet you. Will you come to the palace?|아버지가 뵙고 싶어 하세요. 궁에 와 주시겠어요?|It would be an honor.|영광이에요.
=First, we need you to speak at the Global Forum. The world should hear you.|먼저 국제 포럼에서 연설해 주세요. 세상이 들어야 해요.
두려움과 마주하기|Facing the Fear|Elizabeth|garden|큰 연설을 앞두고 자신이 없어졌어요.|You lose confidence before the big speech.
You have not touched your tea. What is wrong?|차에 손도 안 댔네요. 무슨 일이에요?|I am afraid of making mistakes.|실수할까 봐 두려워요.
Do you know how many mistakes I have made?|내가 실수를 얼마나 했는지 알아요?|I cannot imagine you making any.|실수하시는 모습은 상상이 안 돼요.
Thousands, my dear! What is the worst that could happen?|수천 번이지요! 최악의 경우가 뭘까요?|I could forget my words.|할 말을 잊어버릴 수도 있어요.
And what would you do then?|그럼 어떻게 할래요?|I would breathe and speak from my heart.|숨을 쉬고 마음에서 우러나온 말을 할 거예요.
=You see? You already know the answer. Now drink your tea.|봐요, 답을 이미 알고 있잖아요. 이제 차 마셔요.
친구들의 응원|Cheering Me On|Sophia|cafe|떠나기 전날, 친구들이 모였어요.|Friends gather the day before you leave.
We made you something! Can you guess what it is?|선물을 만들었어요! 뭔지 맞혀 볼래요?|Is it a photo album?|사진 앨범이에요?
Yes! Which picture is your favorite?|맞아요! 어떤 사진이 제일 좋아요?|The one from our street party.|골목 파티 때 사진이요.
You were so shy then. Do you remember that day?|그땐 정말 수줍었죠. 그날 기억나요?|Yes, I said hello to a new life.|네, 새로운 인생에게 인사했죠.
What will you think of when you are on the stage?|무대에 서면 무엇을 떠올릴 거예요?|I will think of all of you.|여러분 모두를 떠올릴 거예요.
=Then you will never be alone up there. Go and shine!|그럼 무대 위에서도 혼자가 아니에요. 가서 빛나요!
떠나는 배|Setting Sail|Victoria|yacht|포럼이 열리는 도시로 출발해요.|You set off for the forum city.
Did you bring everything? Your speech, your dress, your courage?|다 챙겼어요? 연설문, 드레스, 용기?|Yes, all three of them.|네, 셋 다요.
A few years ago you had one suitcase. Do you miss those days?|몇 년 전엔 가방 하나뿐이었죠. 그때가 그리워요?|Sometimes, because everything was new.|가끔요. 모든 게 새로웠으니까요.
Promise me something before we go?|떠나기 전에 하나 약속해 줄래요?|Sure. What is it?|그럼요. 뭔데요?
Stay the same person when the world knows your name. Will you?|세상이 당신 이름을 알게 돼도 지금 그대로일래요?|I promise. I will always be a good neighbor.|약속해요. 언제나 좋은 이웃일게요.
=Then raise the sail. The world is waiting.|그럼 돛을 올려요. 세상이 기다려요.
@세계의 무대|On the World Stage
낯선 도시의 아침|Morning in a New City|Olivia|newyork|포럼이 열리는 뉴욕에 도착했어요.|You arrive in New York for the forum.
We made it! What is your first impression of New York?|도착했어요! 뉴욕의 첫인상은 어때요?|It is loud, tall and full of energy.|시끄럽고 높고 활기가 넘쳐요.
We have two free hours. What shall we do?|두 시간이 비어요. 뭘 할까요?|Let us walk in Central Park.|센트럴 파크를 걸어요.
A man asked me for directions. Do I look like a New Yorker?|어떤 분이 저한테 길을 물었어요. 저 뉴요커 같아요?|Yes, because you walk so fast!|네, 걸음이 정말 빨라서요!
Are you thinking about tomorrow?|내일 생각 하고 있어요?|Yes, but this walk is helping me.|네, 하지만 산책이 도움이 돼요.
=Good. Breathe in the city. Tomorrow it will listen to you.|좋아요. 도시를 들이마셔요. 내일은 도시가 당신 말을 들을 거예요.
사라진 연설문|The Missing Speech|James|newyork|연설 한 시간 전, 연설문이 사라졌어요.|An hour before the talk, your speech is gone.
You look pale. What has happened?|창백해 보여요. 무슨 일이죠?|I left my speech in the taxi.|연설문을 택시에 두고 내렸어요.
Can we call the driver?|기사에게 연락할 수 있나요?|I do not have his number.|번호가 없어요.
You start in one hour. What is your plan?|한 시간 뒤 시작이에요. 계획은요?|I will write three key points on a card.|카드에 핵심 세 가지를 적을게요.
What is the first point?|첫 번째는 뭔가요?|Everyone deserves a second chance.|누구나 두 번째 기회를 가질 자격이 있다는 거요.
=You do not need the paper. You have lived every word.|종이는 필요 없어요. 모든 말을 살아 냈잖아요.
세계 앞에서|Before the World|Charlotte|palace|드디어 포럼 무대에 올랐어요.|You finally stand on the forum stage.
The hall is full. How will you greet them?|회의장이 가득 찼어요. 어떻게 인사할 건가요?|Good morning. I am a neighbor from a small street.|안녕하세요. 작은 골목에서 온 이웃입니다.
They are smiling. What is your main message?|모두 웃고 있어요. 핵심 메시지는요?|A rich life is a life that we share.|풍요로운 삶은 함께 나누는 삶입니다.
Someone asks, is that not too simple? How do you answer?|누가 묻네요. 너무 단순하지 않느냐고요. 어떻게 답할까요?|Simple ideas are often the hardest to live.|단순한 생각이 살아 내기는 가장 어려울 때가 많아요.
How do you want to end?|어떻게 끝맺고 싶으세요?|Please say hello to one new person today.|오늘 새로운 한 사람에게 인사해 주세요.
=Listen to that applause. They are all standing.|저 박수 소리를 들어 봐요. 모두 일어섰어요.
날카로운 기자|The Sharp Journalist|Victoria|newyork|연설 뒤 기자들의 질문을 받아요.|Journalists question you after the speech.
You have rich friends now. Can you still understand poor people?|이제 부유한 친구들이 있잖아요. 여전히 가난한 이들을 이해하나요?|I listen to them every week.|매주 그분들의 이야기를 들어요.
Is charity really the answer?|자선이 정말 답일까요?|It is not the whole answer, but it is a start.|전부는 아니지만 시작은 돼요.
Some say you are just lucky. What do you think?|그저 운이 좋았다는 말도 있어요. 어떻게 생각하세요?|I was lucky to meet good people.|좋은 사람들을 만난 건 행운이었죠.
Last question. What do you fear?|마지막 질문이에요. 무엇이 두려우세요?|I fear forgetting where I came from.|제가 어디서 왔는지 잊는 게 두려워요.
=Honest to the end. Tomorrow's headline will be a good one.|끝까지 솔직하시네요. 내일 기사 제목이 멋지겠어요.
런던의 오후|An Afternoon in London|Elizabeth|london|Elizabeth의 고향 영국에서 차를 마셔요.|Tea with Elizabeth in her home country.
This is where I grew up. Would you like milk in your tea?|여기가 내가 자란 곳이에요. 차에 우유 넣을래요?|Yes, just a little, please.|네, 조금만요.
I left this city with a broken heart. Have you ever had one?|나는 마음이 부서진 채 이 도시를 떠났지요. 그런 적 있어요?|Yes, a long time ago.|네, 오래전에요.
What helped you to heal?|무엇이 마음을 낫게 했나요?|Time, friends and long walks.|시간과 친구와 긴 산책이요.
Would you walk with me to the old bridge?|오래된 다리까지 함께 걸어 줄래요?|I would love to. Take my arm.|좋아요. 제 팔을 잡으세요.
=I was sad when I left. Today I came back smiling.|떠날 땐 슬펐는데, 오늘은 웃으며 돌아왔네요.
교토의 고요|The Quiet of Kyoto|Charlotte|kyoto|바쁜 일정 사이, 교토에서 잠시 쉬어요.|A short rest in Kyoto between busy days.
It is so still here. Can you hear the water?|정말 고요하네요. 물소리 들리세요?|Yes, it sounds like music.|네, 음악 같아요.
We are always so busy. When do you feel most at peace?|우린 늘 바쁘죠. 언제 가장 평화로우세요?|Early in the morning with a cup of tea.|이른 아침 차 한 잔과 함께할 때요.
Do you ever want to stop everything?|모든 걸 멈추고 싶을 때가 있나요?|Sometimes, but rest is enough for me.|가끔요, 하지만 쉬는 것으로 충분해요.
What is one thing you want to do less?|덜 하고 싶은 게 있다면요?|I want to worry less.|걱정을 덜 하고 싶어요.
=Then let us leave one worry in this garden, you and I.|그럼 이 정원에 걱정 하나씩 두고 가요, 우리 둘이.
두 문화의 식탁|A Table of Two Cultures|Daniel|palace|세계 손님들에게 한국 음식을 소개해요.|You introduce Korean food to world guests.
Our guests have never tried Korean food. What should we serve?|손님들이 한국 음식을 처음 드세요. 뭘 낼까요?|Let us start with bibimbap.|비빔밥으로 시작해요.
How would you explain it to them?|어떻게 설명하시겠어요?|It is rice with vegetables and a spicy sauce.|채소와 매콤한 양념을 넣은 밥이에요.
One guest cannot eat spicy food. What can we do?|한 분이 매운 걸 못 드세요. 어떻게 할까요?|We can put the sauce on the side.|양념을 따로 내면 돼요.
They want to know how to say, it is delicious. Can you teach us?|맛있다는 말을 배우고 싶대요. 가르쳐 주시겠어요?|Say, ma-shi-sso-yo!|맛있어요, 라고 하세요!
=Mashisseoyo! Everyone is asking for a second bowl.|맛있어요! 모두 한 그릇 더 달래요.
의견의 충돌|A Clash of Opinions|James|palace|회의에서 두 나라의 의견이 부딪혀요.|Two sides disagree at a meeting.
One side wants to move fast, the other wants to wait. What do you think?|한쪽은 빨리, 다른 쪽은 기다리자고 해요. 어떻게 생각하세요?|Both sides have good reasons.|양쪽 다 이유가 있어요.
But we must decide today. What do you suggest?|하지만 오늘 결정해야 해요. 무엇을 제안하시겠어요?|Let us try it in one city first.|먼저 한 도시에서 해 봐요.
And if it fails?|실패하면요?|Then we learn from it and change the plan.|거기서 배우고 계획을 바꾸면 돼요.
How do we make sure everyone feels heard?|모두의 의견이 존중받게 하려면요?|Each side should speak without interruption.|각자 방해 없이 말하게 해야 해요.
=They shook hands! I have seen this fail for ten years.|악수를 했어요! 10년 동안 실패하는 걸 봐 왔는데 말이죠.
고향에서 온 전화|A Call from Home|Sophia|newyork|Sophia가 급한 전화를 걸어왔어요.|Sophia calls you with urgent news.
I hate to bother you, but the café roof is leaking. Are you busy?|방해하기 싫지만 카페 지붕이 새요. 바빠요?|Never too busy for you. Is anyone hurt?|당신 일인데요. 다친 사람은 없어요?
No, but your shop corner got wet. Are you upset?|없어요. 그런데 당신 가게 자리가 젖었어요. 속상하죠?|Things can be fixed. People come first.|물건은 고치면 돼요. 사람이 먼저예요.
It will cost a lot. What should I do?|돈이 많이 들 거예요. 어떡하죠?|Let me pay for the roof.|지붕값은 제가 낼게요.
I cannot accept that! Why would you do it?|그럴 순 없어요! 왜 그렇게까지 해요?|You gave me my first cup for free.|첫 잔을 그냥 주셨잖아요.
=You remembered a cup of coffee. Come home soon, my friend.|커피 한 잔을 기억하다니. 얼른 돌아와요, 친구.
왕실의 편지|The Royal Letter|Charlotte|palace|왕실에서 공식 초대장이 도착했어요.|An official letter arrives from the palace.
My father read your speech. Guess how many times?|아버지가 연설을 읽으셨어요. 몇 번이나 읽으셨게요?|Twice?|두 번이요?
Five times! He wants to give you a title. What do you say?|다섯 번이요! 칭호를 드리고 싶어 하세요. 어때요?|I do not know what to say. Why me?|뭐라고 해야 할지 모르겠어요. 왜 저죠?
Because you opened doors for others. Will you accept?|다른 이들에게 문을 열어 주었으니까요. 받아 주실래요?|Only if my friends can come, too.|친구들도 올 수 있다면요.
How many friends should I expect?|몇 분이나 오실까요?|The whole street!|골목 전체요!
=The palace has never had such guests. I cannot wait!|궁에 그런 손님들은 처음이에요. 정말 기대돼요!
@진짜 풍요로운 삶|A Truly Rich Life
골목의 소동|The Whole Street|Emma|cafe|온 동네가 궁에 갈 준비로 들썩여요.|The whole street gets ready for the palace.
Everyone needs something to wear! Where do we begin?|다들 입을 옷이 필요해요! 어디서부터 시작하죠?|Let us help the older neighbors first.|어르신들부터 도와드려요.
Mr. Lee says he only has one old suit. What can we do?|이 아저씨는 낡은 양복 한 벌뿐이래요. 어쩌죠?|We can fix it and add a new tie.|고쳐서 새 넥타이를 매 드려요.
And what will you wear?|당신은 뭘 입을 거예요?|The green dress, of course.|당연히 초록 드레스죠.
Are you nervous about the King?|국왕을 만나는 게 떨려요?|No, I am more worried about the bus!|아니요, 버스가 더 걱정이에요!
=Forty neighbors on one bus! This will be a day to remember.|이웃 마흔 명이 버스 한 대에! 잊지 못할 날이 되겠어요.
궁전의 문|The Palace Gate|Daniel|palace|드디어 궁전 문 앞에 섰어요.|You finally stand before the palace gate.
Good evening. May I see your invitation, please?|안녕하세요. 초대장을 보여 주시겠습니까?|Here it is. There are forty of us.|여기요. 저희는 마흔 명이에요.
Forty! Is that child holding a cat?|마흔이요! 저 아이가 고양이를 안고 있나요?|Yes, the cat is part of the family.|네, 고양이도 가족이에요.
I see. Is this your first visit to the palace?|그렇군요. 궁은 처음이신가요?|Yes, for all of us.|네, 모두 처음이에요.
Would your guests like to see the garden first?|손님들께서 먼저 정원을 보시겠어요?|They would love that. Thank you.|정말 좋아할 거예요. 감사해요.
=Then welcome, all forty of you. And the cat.|그럼 마흔 분 모두 환영합니다. 고양이도요.
국왕의 질문|The King's Question|Charlotte|palace|Charlotte가 국왕의 질문을 전해 줘요.|Charlotte passes on the King's questions.
My father asks, what is the secret of a happy street?|아버지께서 물으세요. 행복한 골목의 비결이 뭐냐고요.|We know each other's names.|서로의 이름을 알아요.
He is smiling. He asks, what should a king do better?|웃으시네요. 왕이 무엇을 더 잘해야 하느냐고 물으세요.|He should have coffee with ordinary people.|평범한 사람들과 커피를 마셔야 해요.
He laughed out loud! Is there anything you would ask him?|크게 웃으셨어요! 여쭤보고 싶은 게 있나요?|What makes you happy, Your Majesty?|폐하를 행복하게 하는 건 무엇인가요?
He said, nobody has asked me that in thirty years. What do you think of that?|30년 동안 아무도 묻지 않았대요. 어떻게 생각하세요?|Then let us ask more often.|그럼 더 자주 물어봐요.
=He wants to visit your café. Yes, the King!|당신 동네 카페에 오고 싶으시대요. 네, 국왕께서요!
왕관의 무게|The Weight of the Crown|Charlotte|palace|Charlotte가 왕위를 앞두고 고민을 털어놔요.|Charlotte shares her worry about becoming queen.
One day I will be queen. Sometimes I want to run away. Is that terrible?|언젠가 저는 여왕이 돼요. 가끔 도망치고 싶어요. 나쁜 걸까요?|No, it is very human.|아니요, 아주 인간적인 거예요.
How do you carry a heavy responsibility?|무거운 책임을 어떻게 짊어지세요?|I share it with people I trust.|믿는 사람들과 나눠요.
What if I make the wrong choice?|제가 잘못된 선택을 하면요?|Say sorry and try to make it right.|사과하고 바로잡으려 하면 돼요.
Will you still be my friend when I wear the crown?|제가 왕관을 써도 친구로 있어 줄래요?|Always. I will save your seat at the café.|언제나요. 카페에 자리를 맡아 둘게요.
=Then I am not afraid. Thank you, my friend.|그럼 두렵지 않아요. 고마워요, 친구.
국왕과 커피 한 잔|Coffee with the King|Sophia|cafe|국왕이 정말로 카페에 온대요.|The King is really coming to the café.
He is coming in ten minutes! What do I do with my hands?|10분 뒤에 오신대요! 제 손은 어디 둬야 하죠?|Just make coffee like every day.|평소처럼 커피를 만들어요.
What should I call him? Your Highness? Sir?|뭐라고 부르죠? 전하? 선생님?|Say, Your Majesty, and then smile.|폐하라고 하고 웃어 줘요.
He asked for your favorite. What was it again?|당신이 제일 좋아하는 걸 달라세요. 뭐였죠?|A warm latte by the window.|창가에서 마시는 따뜻한 라테요.
He left a note for you. Can you read it to me?|쪽지를 남기셨어요. 읽어 줄래요?|It says, this is the best seat in my kingdom.|내 왕국에서 가장 좋은 자리라고 쓰여 있어요.
=I am framing that note. First cup on the house, even for kings!|그 쪽지 액자에 넣을래요. 첫 잔은 공짜예요, 왕이라도요!
오래된 사진|The Old Photograph|Olivia|room|친구들과 옛 사진을 보며 이야기해요.|You look at old photos with friends.
Look, your first day here! What do you see in her face?|봐요, 여기 온 첫날이에요! 얼굴에서 뭐가 보여요?|She looks scared but hopeful.|무섭지만 희망차 보여요.
If you could talk to her, what would you say?|그녀와 이야기할 수 있다면 뭐라고 할래요?|You are braver than you think.|넌 생각보다 용감해.
Which day would you live again?|어떤 날을 다시 살고 싶어요?|The rainy day of our indoor picnic.|비 오던 날 실내 소풍이요.
Me too! What picture should we take next?|저도요! 다음엔 어떤 사진을 찍을까요?|One with everybody in it.|모두가 나온 사진이요.
=Then next Sunday, on our street. Tell everyone!|그럼 다음 일요일, 우리 골목에서요. 모두에게 알려요!
물려주는 가게|Passing It On|Emma|cafe|로즈 레터를 직원에게 물려주기로 했어요.|You decide to pass on Rose Letter.
You are giving her the shop? Are you sure about this?|가게를 물려준다고요? 정말이에요?|Yes, she loves it as much as I do.|네, 저만큼이나 사랑하거든요.
What advice did you give her?|어떤 조언을 해 줬어요?|Listen first, sell later.|먼저 듣고, 나중에 팔라고요.
Will you miss it?|그리울까요?|Every day, but I live upstairs!|매일요, 하지만 위층에 살잖아요!
So what will you do with your time?|그럼 이제 시간을 어떻게 보낼 거예요?|I want to teach English to beginners.|초보자들에게 영어를 가르치고 싶어요.
=You, a teacher! Of course. Who better than you?|당신이 선생님이라니! 당연하죠. 누가 더 잘하겠어요?
첫 수업|The First Class|Elizabeth|cafe|이번엔 내가 선생님이 되었어요.|This time, you are the teacher.
I came to watch your class. May I sit in the back?|수업을 보러 왔어요. 뒤에 앉아도 될까요?|Please do. I am a little nervous.|그럼요. 저 조금 떨려요.
A student says, my English is terrible. What do you tell her?|학생이 제 영어는 엉망이에요, 하네요. 뭐라고 할래요?|Mistakes mean you are trying.|실수는 노력하고 있다는 뜻이에요.
What is the first sentence you will teach?|첫 문장으로 뭘 가르칠 건가요?|Is this seat taken?|이 자리 누가 있나요?
Why that one, out of all sentences?|많은 문장 중에 왜 그거죠?|Because it can begin a friendship.|우정을 시작하게 해 주니까요.
=I have known many teachers. You are one of the good ones.|많은 선생님을 알지만, 당신은 좋은 선생님이에요.
모두의 식탁|A Table for Everyone|James|garden|골목에 긴 식탁을 놓고 모두가 모였어요.|Everyone gathers at a long table on the street.
What a long table! How many people are here?|정말 긴 식탁이네요! 몇 명이나 왔죠?|More than a hundred, I think.|백 명이 넘는 것 같아요.
I have seen many rich people. May I ask, what makes you rich?|저는 부자를 많이 봤어요. 당신을 부유하게 하는 건 뭔가요?|This table and the people around it.|이 식탁과 둘러앉은 사람들이요.
And if you lost all your money tomorrow?|내일 돈을 다 잃는다면요?|I would start again with a cup of coffee.|커피 한 잔으로 다시 시작할 거예요.
Will you say a few words to everyone?|모두에게 한마디 해 주시겠어요?|Thank you for being my family.|제 가족이 되어 주셔서 감사해요.
=As a banker, I must say this is the best investment I have seen.|은행가로서 말하는데, 제가 본 최고의 투자네요.
새 이웃|The New Neighbor|Sophia|room|옆집에 누군가 이사 왔어요. 이번엔 내가 문을 두드려요.|Someone moves in next door. This time, you knock.
Did you hear? Someone new moved in next door. Will you say hello?|들었어요? 옆집에 누가 새로 이사 왔대요. 인사하러 갈래요?|Yes, I will bring some cookies.|네, 쿠키를 좀 가져갈게요.
She looks a little lost, like you did. What will you say first?|예전의 당신처럼 조금 막막해 보여요. 처음에 뭐라고 할래요?|Hello! Did you just move in today?|안녕하세요! 오늘 막 이사 오셨어요?
She says her English is not good. What will you tell her?|영어를 잘 못한대요. 뭐라고 해 줄래요?|Do not worry. We have plenty of time.|걱정 마세요. 시간은 충분해요.
So, is this the end of your story?|그럼 이게 당신 이야기의 끝인가요?|No, it is the beginning of hers.|아니요, 그분 이야기의 시작이에요.
=Then put the coffee on, neighbor. We have a new life to welcome.|그럼 커피를 올려요, 이웃님. 맞이할 새 인생이 있잖아요.
`;
export const CH=[],STORIES=[];
{let cur=null,s=null;for(const l of RAW.trim().split('\n')){const p=(l[0]==='@'||l[0]==='='?l.slice(1):l).split('|');
  if(l[0]==='@'){CH.push({ko:p[0],en:p[1]});continue}
  if(p.length===6){s={id:STORIES.length+1,ch:CH.length,ko:p[0],en:p[1],npc:p[2],scene:p[3],sko:p[4],sen:p[5],b:[]};STORIES.push(s);continue}
  if(l[0]==='='){s.end=[p[0],p[1]];continue}
  s.b.push({q:[p[0],p[1]],ex:[p[2],p[3]]})}}
export const story=id=>STORIES[id-1];
export const prize=id=>60+story(id).ch*10; // 1장 $70 → 10장 $160

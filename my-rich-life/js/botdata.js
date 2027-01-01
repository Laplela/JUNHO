// 자유 대화 봇의 대본. AI를 쓰지 않고, 예상되는 말과 미리 만든 답변만으로 대화한다.
// INTENTS 한 줄: 알아듣는 표현(정규식) ## 답변|번역 ## 답변|번역 ... ## ?이어서 물을 말|번역
// {npc} 친구 이름, {job} 직업, {likes} 좋아하는 것, {from} 고향, {me} 플레이어가 알려 준 이름
const INTENTS_RAW=String.raw`
\b(what('?s| is) your name|who are you)\b ## I am {npc}. It is lovely to talk with you.|저는 {npc}예요. 이야기하게 되어 반가워요. ## My name is {npc}. My friends just call me that, too.|제 이름은 {npc}예요. 친구들도 그냥 그렇게 불러요. ## ?And what should I call you?|그럼 뭐라고 불러 드릴까요?
\b(are you|you('?re| are)) (a |an )?(real|human|robot|bot|ai|machine|computer|person)\b ## I am a character in this game. My answers were written before we met, but I enjoy our talks.|저는 이 게임 속 인물이에요. 답변은 미리 쓰여 있지만 이야기 나누는 건 즐거워요. ## I am not a real person. I am here so you can practice English comfortably.|진짜 사람은 아니에요. 편하게 영어를 연습하시라고 여기 있어요.
\bhow old are you\b ## A lady never counts, and a friend never asks twice! Let us say I am young at heart.|나이는 세지 않는 법이죠! 마음만은 젊다고 해 둘게요. ## Old enough to love quiet mornings.|조용한 아침을 사랑할 만큼은 먹었어요.
\bwhere (are|do) you (from|come|live)\b|\byour hometown\b ## I am from {from}.|제 고향 이야기예요. 저는 {from} 출신이에요. ## I come from {from}. I still think about it often.|저는 {from}에서 왔어요. 지금도 자주 생각나요. ## ?Where did you grow up?|어디에서 자라셨어요?
\bwhat do you do\b|\byour job\b|\bdo you work\b ## I work as a {job}. Every day is a little different.|저는 {job} 일을 해요. 하루하루가 조금씩 달라요. ## I am a {job}. I like my work most of the time!|저는 {job}예요. 대체로 일이 좋아요! ## ?What do you do on a normal day?|보통 하루를 어떻게 보내세요?
\b(what do you like|your hobby|your hobbies|what do you enjoy|free time)\b.*\?|\bwhat are your hobbies\b ## I love {likes}.|저는 {likes}를 좋아해요. ## When I have time, I enjoy {likes}.|시간이 나면 {likes}를 즐겨요. ## ?What about you? What do you enjoy?|당신은요? 뭘 즐기세요?
\b(how are you|how('?s| is) it going|how do you do|how have you been)\b ## I am very well, thank you for asking.|아주 잘 지내요, 물어봐 줘서 고마워요. ## Pretty good! Better now that you are here.|꽤 좋아요! 당신이 오니 더 좋네요. ## I had a busy morning, but I am fine now.|아침엔 바빴지만 지금은 괜찮아요. ## ?And how are you feeling today?|당신은 오늘 기분이 어때요?
\bwhat are you doing\b ## I was just having a cup of tea and thinking.|차 한잔하며 생각하고 있었어요. ## Nothing special. I was hoping you would come.|별일 없어요. 당신이 오길 기다렸어요.
\bdo you have (a |any )?(family|husband|wife|boyfriend|girlfriend|kids|children|brother|sister)s?\b|\bare you married\b ## I have a small family, and my friends are part of it.|작은 가족이 있고, 친구들도 그 일부예요. ## My friends are my family here.|여기선 친구들이 제 가족이에요. ## ?Tell me about your family, if you like.|괜찮다면 가족 이야기를 들려주세요.
\bdo you have (a |any )?(pet|dog|cat)s?\b ## Not now, but I had a cat when I was young.|지금은 없지만 어릴 때 고양이가 있었어요. ## I feed the birds by my window. Does that count?|창가의 새들에게 먹이를 줘요. 그것도 포함될까요? ## ?Do you have a pet?|반려동물이 있으세요?
\b(what('?s| is) your favou?rite|do you have a favou?rite) (food|dish|meal)\b ## I could eat fresh bread every day.|갓 구운 빵은 매일 먹을 수 있어요. ## A simple soup made by a friend. Nothing beats it.|친구가 끓여 준 소박한 수프요. 최고예요. ## ?What is your favorite food?|제일 좋아하는 음식이 뭐예요?
\b(what('?s| is) your favou?rite) (colou?r)\b ## Dark green. It makes me feel calm.|진초록이요. 마음이 차분해져요. ## ?Which color do you like?|무슨 색을 좋아하세요?
\b(what('?s| is) your favou?rite) (movie|film|book|song|music|season|place|animal|flower|sport)\b ## That is hard to choose! Today I would say the one that reminds me of spring.|고르기 어렵네요! 오늘은 봄을 떠올리게 하는 걸로 할게요. ## I change my mind every week. That is half the fun.|매주 바뀌어요. 그게 재미죠. ## ?What is yours?|당신은요?
\bdo you (like|love|enjoy)\b ## I do, especially on a slow day.|좋아해요, 특히 느긋한 날에요. ## Yes, but I like it more with good company.|네, 하지만 좋은 사람과 함께면 더 좋아요. ## Not every day, but now and then.|매일은 아니지만 가끔요. ## ?Do you?|당신은요?
\b(can|could) you (cook|bake)\b ## I can make three dishes, and one of them is toast!|세 가지 요리를 할 수 있는데, 하나는 토스트예요! ## ?What can you cook?|무슨 요리를 할 줄 아세요?
\bcan you (speak|understand) korean\b|\bspeak korean\b ## Only a little: annyeonghaseyo! Let us practice English together.|아주 조금요. 안녕하세요! 우리 영어를 같이 연습해요. ## I know a few words, but your English is doing great.|몇 마디 알지만, 당신 영어가 아주 잘하고 있어요.
\bcan you (help|teach) me\b|\bhelp me with (my )?english\b ## Of course. Just keep talking, and do not worry about mistakes.|물론이죠. 계속 이야기하고 실수는 걱정 마세요. ## Gladly. Short sentences are the best way to start.|기꺼이요. 짧은 문장이 시작하기에 제일 좋아요. ## ?What would you like to talk about today?|오늘은 무슨 이야기를 하고 싶으세요?
\bhow do (you|i) say\b ## Try saying it with simple words you already know. I will understand.|이미 아는 쉬운 말로 해 보세요. 알아들을게요. ## You can type it in Korean, too. I know some common phrases.|한국어로 써도 돼요. 자주 쓰는 표현은 몇 개 알거든요.
\bwhat time is it\b ## I am not wearing my watch, but it feels like tea time.|시계를 안 찼지만 차 마실 시간 같네요. ## Time to enjoy a good chat, I think!|즐겁게 수다 떨 시간이죠!
\bwhat day is it\b|\bwhat is the date\b ## A good day to talk with a friend!|친구와 이야기하기 좋은 날이죠! ## ?Do you have any plans today?|오늘 계획이 있으세요?
\b(how('?s| is) the weather|what('?s| is) the weather)\b ## It is soft and sunny here.|여기는 포근하고 화창해요. ## ?How is the weather where you are?|그쪽 날씨는 어때요?
\b(tell me|say) (a |another )?(joke|something funny)\b|\bmake me laugh\b ## Why did the coffee go to the police? It got mugged!|커피가 왜 경찰서에 갔게요? 머그(mugged)를 당해서요! ## What do you call a sleeping dinosaur? A dino-snore!|자는 공룡을 뭐라고 할까요? 다이노-스노어(코 고는 공룡)! ## Why are fish so smart? Because they live in schools!|물고기는 왜 똑똑할까요? 떼(school)로 사니까요! ## ?Do you know any jokes?|아는 농담 있으세요?
\b(tell me|do you know) (a |any )?(story|stories)\b ## Once, a neighbor left cookies at every door on our street. We never found out who.|한번은 누가 우리 골목 집집마다 쿠키를 놓고 갔어요. 누군지 끝내 몰랐죠. ## When I was ten, I got lost in a market and made my first friend there.|열 살 때 시장에서 길을 잃었는데, 거기서 첫 친구를 사귀었어요. ## ?Do you have a story like that?|그런 이야기 있으세요?
\b(sing|can you sing)\b.*\?|\bsing (me )?a song\b ## Oh, you do not want to hear me sing! The cats run away.|제 노래는 안 듣는 게 좋아요! 고양이들이 도망가요. ## ?Do you like to sing?|노래 부르는 거 좋아하세요?
\b(do you love me|i love you|marry me|be my (girlfriend|boyfriend))\b ## That is sweet of you. I am happy to be your practice friend.|다정하시네요. 저는 당신의 연습 친구라서 기뻐요. ## You are kind. I hope you share those words with the people around you, too.|친절하세요. 그 말을 주변 분들께도 나눠 주시면 좋겠어요.
\byou('?re| are) (so |very |really )?(kind|nice|sweet|beautiful|pretty|funny|smart|great|amazing|lovely|cool|good)\b ## Oh, thank you! You just made my day.|어머, 고마워요! 덕분에 기분이 좋아졌어요. ## That is kind of you to say. You are pretty wonderful yourself.|그렇게 말해 줘서 고마워요. 당신도 참 멋져요.
\byou('?re| are) (stupid|dumb|ugly|boring|bad|wrong|annoying|mean)\b|\bshut up\b|\bi hate you\b ## I am sorry you feel that way. Shall we talk about something else?|그렇게 느끼셨다니 미안해요. 다른 이야기를 해 볼까요? ## Fair enough. I will try to be better company.|그럴 수 있죠. 더 좋은 말동무가 되어 볼게요.
\b(nice|good|great|pleased|happy) to (meet|see) you\b ## The pleasure is all mine.|저야말로 반가워요. ## It is good to see you, too!|저도 반가워요! ## ?How has your day been so far?|오늘 하루는 어땠어요?
^\W*(hi|hello|hey|good (morning|afternoon|evening)|greetings)\b.{0,18}$ ## Hello there! I am glad you came.|안녕하세요! 와 줘서 기뻐요. ## Hi! Come and sit with me.|안녕! 여기 와서 앉아요. ## Hey! I was just thinking about you.|안녕! 마침 생각하고 있었어요. ## ?How is your day going?|오늘 하루는 어때요?
\b(thank you|thanks|thank u)\b.{0,20}$ ## You are very welcome.|천만에요. ## Any time. That is what friends are for.|언제든요. 친구 좋다는 게 뭐겠어요. ## My pleasure!|제가 더 기뻐요!
\b(i'?m|i am) sorry\b|^\W*sorry\W*$ ## No need to be sorry at all.|전혀 미안해하지 않아도 돼요. ## Please do not worry about it.|걱정하지 마세요.
\b(bye|goodbye|see you|good night|talk to you later|i have to go|i need to go|i must go|gotta go)\b ## It was lovely talking with you. Come back soon!|이야기 나눠서 즐거웠어요. 또 오세요! ## Take care of yourself. I will be right here.|몸조심하세요. 저는 여기 있을게요. ## Good night, and sweet dreams when you get there.|편안한 밤 되시고 좋은 꿈 꾸세요.
\bwhat should (we|i) (talk|say)\b|\b(change|another|different) (the )?(topic|subject)\b|\bsomething else\b ## Sure, let us change the subject.|좋아요, 화제를 바꿔요. ## Good idea. I have plenty of questions!|좋은 생각이에요. 물어볼 게 많거든요!
\b(my english is (bad|poor|terrible|not good)|i can'?t speak english|i'?m not good at english|english is (hard|difficult))\b ## I understood every word, so you are doing well.|한 마디도 빠짐없이 알아들었으니 잘하고 있는 거예요. ## Everyone feels that way sometimes. You are brave to try.|누구나 가끔 그렇게 느껴요. 해 보는 게 용감한 거예요. ## ?What is the hardest part of English for you?|영어에서 뭐가 제일 어려우세요?
\b(pronunciation|grammar|vocabulary|listening|speaking)\b ## That takes time, like growing a garden.|정원 가꾸듯 시간이 걸리는 일이에요. ## A little practice every day works wonders.|매일 조금씩 하면 놀랍게 늘어요. ## ?How do you usually study English?|영어 공부는 보통 어떻게 하세요?
\b(why|how come).{0,40}\?\s*$ ## Good question! I think it is because people are all a little different.|좋은 질문이에요! 사람이 다 조금씩 달라서 그런 것 같아요. ## I have wondered about that, too. I do not have a perfect answer.|저도 궁금했어요. 완벽한 답은 없네요. ## ?What do you think the reason is?|이유가 뭐라고 생각하세요?
\bwhat do you think\b|\byour opinion\b ## I think you should trust your own feeling on this one.|이건 당신의 느낌을 믿는 게 좋을 것 같아요. ## In my opinion, the simple way is often the best way.|제 생각엔 단순한 방법이 가장 좋을 때가 많아요.
\b(give me|any|need some|need your) advice\b|\bwhat should i do\b ## Take one small step today. The rest can wait.|오늘 작은 한 걸음만 내디뎌요. 나머지는 기다려도 돼요. ## Talk to someone you trust, and sleep on it.|믿는 사람과 이야기하고 하룻밤 자며 생각해 봐요. ## ?What feels right to you?|마음은 어느 쪽으로 기울어요?
\b(meaning of life|happiness)\b|\bwhat makes you happy\b ## For me, it is a warm cup and a good friend.|저에겐 따뜻한 차 한 잔과 좋은 친구예요. ## I think happiness hides in small things.|행복은 작은 것에 숨어 있는 것 같아요. ## ?What small thing makes you happy?|어떤 작은 일이 당신을 행복하게 해요?
\b(let'?s (go|eat|drink|have|walk|meet|play|dance)|shall we|do you want to|would you like to|come (with me|to my))\b ## I would love that! You choose the day.|정말 좋아요! 날짜는 당신이 골라요. ## What a lovely invitation. Count me in!|멋진 초대네요. 저도 낄래요! ## ?When shall we go?|언제 갈까요?
\bhow about (a |some )?\w+ ## That sounds like a good idea to me.|좋은 생각 같아요. ## Yes, why not!|네, 안 될 것 없죠!
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(sad|down|depressed|blue|unhappy|lonely|alone|upset)\b ## I am sorry you are feeling this way. Thank you for telling me.|그런 마음이라니 안타까워요. 말해 줘서 고마워요. ## That sounds heavy. You do not have to hide it here.|마음이 무겁겠어요. 여기선 숨기지 않아도 돼요. ## ?Is there someone close to you who you can talk with today?|오늘 이야기 나눌 수 있는 가까운 분이 있으세요?
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(tired|exhausted|sleepy)\b ## Then let us go slowly today.|그럼 오늘은 천천히 해요. ## You have worked hard. A short rest would be good.|수고 많으셨어요. 잠깐 쉬는 게 좋겠어요. ## ?What made you so tired?|무엇 때문에 그렇게 피곤하세요?
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(happy|glad|great|good|fine|excited|wonderful|fantastic|okay|ok|well)\b ## I am so glad to hear that!|그 말을 들으니 정말 기뻐요! ## Your good mood is catching.|좋은 기분이 저한테도 옮네요. ## ?Did something nice happen?|좋은 일이 있었어요?
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(angry|mad|annoyed|frustrated|stressed)\b ## That is understandable. Take a deep breath with me.|그럴 만해요. 저와 함께 깊게 숨 쉬어 봐요. ## Some days are like that. I am listening.|그런 날도 있죠. 듣고 있어요. ## ?Do you want to tell me what happened?|무슨 일이 있었는지 말해 줄래요?
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(nervous|worried|afraid|scared|anxious)\b ## It is normal to feel that way before something important.|중요한 일을 앞두면 누구나 그래요. ## You are braver than you think.|당신은 생각보다 용감해요. ## ?What worries you the most?|뭐가 제일 걱정돼요?
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(bored)\b ## Then I have a question to wake us up!|그럼 잠 깨는 질문을 하나 할게요! ## ?If you could go anywhere right now, where would you go?|지금 당장 어디든 갈 수 있다면 어디로 가고 싶으세요?
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(hungry|thirsty|starving)\b ## Me too, now that you mention it!|말씀하시니 저도 그래요! ## Please get something nice. I will wait.|맛있는 거 드세요. 기다릴게요. ## ?What would you like to have?|뭘 드시고 싶으세요?
\b(i'?m|i am|feel|feeling) (so |very |really |a little |a bit )?(sick|ill|unwell)\b|\b(have|got) a (cold|fever|headache|stomachache)\b|\bmy (back|head|knee|leg|stomach|tooth|neck|arm|shoulder) hurts\b ## Oh no. Please rest and drink something warm.|저런. 푹 쉬고 따뜻한 걸 드세요. ## I hope you feel better soon. See a doctor if it does not get better.|얼른 나으시길 바라요. 나아지지 않으면 병원에 가 보세요. ## ?How long have you felt this way?|언제부터 그러셨어요?
\b(died|passed away|funeral)\b ## I am so sorry for your loss.|정말 마음이 아프네요. ## That must hurt deeply. Take all the time you need.|많이 아프시겠어요. 필요한 만큼 시간을 가지세요. ## ?Would you like to share a happy memory?|행복했던 기억을 나눠 주시겠어요?
\b(it'?s|today is|it is) my birthday\b|\bmy birthday\b ## Happy birthday! I hope someone brings you a big cake.|생일 축하해요! 커다란 케이크를 받으시길요. ## ?How do you like to celebrate?|어떻게 축하하는 걸 좋아하세요?
\b(got|found|have) a (new )?job\b|\bgot promoted\b|\bpassed (the|my) (test|exam)\b|\bi won\b ## Congratulations! You earned it.|축하해요! 그럴 자격이 있어요. ## That is wonderful news! I am proud of you.|정말 좋은 소식이에요! 자랑스러워요. ## ?How did you celebrate?|어떻게 축하했어요?
\b(lost my job|failed|broke up|divorced?|got fired)\b ## That must have been hard. I am glad you told me.|힘드셨겠어요. 말해 줘서 고마워요. ## One closed door does not end the story.|문 하나가 닫혔다고 이야기가 끝나는 건 아니에요. ## ?How are you holding up?|지금은 어떻게 지내고 계세요?
\b(getting|got|am) married\b|\bwedding\b ## How romantic! Weddings always make me cry.|낭만적이네요! 결혼식은 늘 눈물이 나요. ## ?What was the best moment?|가장 좋았던 순간은요?
\b(grand(son|daughter|child|children|kids?)|baby)\b ## Little ones bring so much light into a home.|아이들은 집을 환하게 해 주죠. ## You must be so proud.|정말 자랑스러우시겠어요. ## ?What do you like to do together?|함께 뭘 하는 걸 좋아하세요?
\bmy (husband|wife|partner)\b ## It is nice to have someone to share the days with.|하루하루를 나눌 사람이 있다는 건 좋은 일이에요. ## ?How did you two meet?|두 분은 어떻게 만나셨어요?
\bmy (son|daughter|kids?|children)\b ## Children grow up so fast, do they not?|아이들은 참 빨리 크죠? ## ?What are they like?|어떤 아이예요?
\bmy (mother|father|mom|dad|parents|grandmother|grandfather|grandma|grandpa)\b ## Parents teach us more than they know.|부모님은 스스로 아시는 것보다 더 많은 걸 가르쳐 주시죠. ## ?What did you learn from them?|그분께 무엇을 배우셨어요?
\bmy (brother|sister|siblings?|cousin|aunt|uncle)\b ## Growing up together makes a special bond.|함께 자라면 특별한 정이 생기죠. ## ?Are you two close?|사이가 가까우세요?
\bmy (best )?friends?\b ## A good friend is worth more than gold.|좋은 친구는 금보다 값져요. ## ?What do you like most about your friend?|친구의 어떤 점이 제일 좋아요?
\bmy (boss|coworkers?|colleagues?|company|office|work)\b|\bi work (at|in|for|as)\b ## Work can fill up the whole week, can it not?|일이 일주일을 가득 채우기도 하죠? ## That sounds like an important job.|중요한 일 같네요. ## ?What is the best part of your work?|일에서 가장 좋은 점은 뭐예요?
\b(retired|retirement)\b ## Freedom at last! You have earned it.|드디어 자유네요! 충분히 누리셔도 돼요. ## ?How do you spend your days now?|요즘은 하루를 어떻게 보내세요?
\b(house ?work|clean(ed|ing)?|laundry|dishes|ironing)\b ## A clean home makes the mind feel lighter.|집이 깨끗하면 마음도 가벼워지죠. ## Ah, the work that never ends!|아, 끝이 없는 일이죠! ## ?Which housework do you dislike the most?|제일 싫은 집안일은 뭐예요?
\b(shop(ping|ped)?|bought|buy)\b ## Ooh, tell me more. I love hearing about little treasures.|오, 더 들려주세요. 작은 보물 이야기를 좋아해요. ## ?What was the last thing you bought for yourself?|마지막으로 자신을 위해 산 게 뭐예요?
\b(money|expensive|save|saving|rich|budget|price)\b ## Money is useful, but peace of mind is priceless.|돈은 유용하지만 마음의 평화는 값을 매길 수 없죠. ## Small savings grow like seeds.|작은 저축은 씨앗처럼 자라요. ## ?What would you like to save for?|무엇을 위해 저축하고 싶으세요?
\b(rain(y|ing)?|snow(y|ing)?|storm)\b ## Weather like that makes me want hot soup.|그런 날씨면 뜨거운 수프가 생각나요. ## I like the sound of it on the window.|창에 부딪히는 소리가 좋아요. ## ?What do you do on days like that?|그런 날엔 뭘 하세요?
\b(sunny|warm|hot|cold|windy|cloudy|humid) (today|outside|day|weather)?\b ## The weather can change a whole mood.|날씨가 기분을 바꾸기도 하죠. ## ?Which kind of weather do you like best?|어떤 날씨를 제일 좋아하세요?
\b(spring|summer|autumn|fall|winter)\b ## Every season has its own color.|계절마다 자기 색이 있죠. ## ?What do you look forward to in that season?|그 계절에 뭘 기대하세요?
\b(christmas|new year|chuseok|seollal|holidays?|thanksgiving)\b ## Holidays always smell like good food to me.|명절이면 늘 맛있는 냄새가 떠올라요. ## ?How does your family spend it?|가족들과 어떻게 보내세요?
\b(sleep|slept|dream(ed|t)?|nap)\b ## Good sleep is the best medicine.|잠이 보약이죠. ## ?How did you sleep last night?|어젯밤엔 잘 주무셨어요?
\b(breakfast|lunch|dinner|supper)\b ## A good meal makes a good day.|좋은 식사가 좋은 하루를 만들죠. ## Now I am getting hungry!|저도 배고파지네요! ## ?Who did you eat with?|누구와 함께 드셨어요?
\b(diet|healthy|health|exercise|gym|lose weight)\b ## Taking care of yourself is a kind of love.|스스로를 돌보는 것도 사랑이에요. ## ?What small habit makes you feel good?|어떤 작은 습관이 기분을 좋게 해요?
\b(phone|internet|youtube|computer|online|app|smartphone)\b ## Technology is handy, but I still write letters.|기술은 편리하지만 저는 아직도 편지를 써요. ## ?What do you use it for most?|주로 무엇에 쓰세요?
\b(news|politics|election|president)\b ## I like to leave heavy topics outside and enjoy the chat.|무거운 주제는 밖에 두고 수다를 즐기는 편이에요. ## ?Did anything small and nice happen this week?|이번 주에 작고 좋은 일 있었어요?
\b(god|church|temple|pray(er|ed|ing)?|faith)\b ## It is good to have a quiet place for the heart.|마음을 위한 조용한 곳이 있다는 건 좋은 일이에요. ## ?What gives you strength?|무엇이 힘이 되어 주나요?
\b(school|student|university|college|teacher|class|study(ing)?|learn(ed|ing)?)\b ## Learning keeps us young.|배움은 우리를 젊게 해요. ## It is never too late to learn.|배움에 늦은 때는 없어요. ## ?What was your favorite subject?|어떤 과목을 좋아하셨어요?
\b(when i was (young|a child|little|a girl|a boy))\b|\bchildhood\b ## Childhood memories shine in their own way.|어린 시절 기억은 나름대로 반짝이죠. ## ?What else do you remember from that time?|그때 또 뭐가 기억나세요?
\b(my dream is|i hope|i wish|someday|one day)\b ## Hold on to that. Dreams like company.|그 마음 꼭 간직하세요. ## I hope I get to hear that it came true.|이루어졌다는 소식을 듣고 싶네요. ## ?What is the first step toward it?|그걸 향한 첫걸음은 뭘까요?
\b(i (can'?t|cannot|could not|couldn'?t))\b ## Not yet, maybe. Little by little.|아직은 아닐지도요. 조금씩요. ## That is all right. Nobody can do everything.|괜찮아요. 모든 걸 다 할 수 있는 사람은 없어요. ## ?Would you like to learn how?|배워 보고 싶으세요?
\b(yesterday|last (night|week|month|year|weekend))\b ## Thank you for sharing that with me.|나눠 줘서 고마워요. ## That sounds like a day to remember.|기억에 남는 날이었겠어요. ## ?What was the best part?|제일 좋았던 부분은요?
\b(tomorrow|next (week|month|year|weekend)|tonight|this weekend)\b ## It is nice to have something to look forward to.|기대할 일이 있다는 건 좋은 거죠. ## ?Are you ready for it?|준비는 되셨어요?
\b(i don'?t like|i hate|i dislike)\b ## Fair enough, we all have our tastes.|그럴 수 있죠, 취향은 다 다르니까요. ## Ha, I know a few people who would agree.|하하, 동의할 사람을 몇 명 알아요. ## ?What do you like instead?|대신 뭘 좋아하세요?
\bit depends\b ## Very true. Life is full of that.|정말 그래요. 인생은 그런 일로 가득하죠. ## ?What does it depend on?|무엇에 따라 달라지나요?
^\W*(really|wow|oh|i see|cool|nice|great|awesome|interesting|amazing)\W*$ ## I know, right?|그렇죠? ## I am glad you think so!|그렇게 생각하신다니 기뻐요!
\b(ha ?ha|lol|hehe|funny)\b ## I like it when you laugh.|웃으시니 좋네요. ## Laughter suits you!|웃음이 잘 어울려요!
`;
// 낱말 분류: 이름=한국어, 분류별 대답 틀이 낱말과 결합된다
const LEX_RAW=`
food:kimchi=김치,bibimbap=비빔밥,bulgogi=불고기,tteokbokki=떡볶이,noodles=국수,ramen=라면,pasta=파스타,pizza=피자,steak=스테이크,chicken=치킨,fish=생선,sushi=초밥,soup=수프,stew=찌개,salad=샐러드,sandwich=샌드위치,bread=빵,cake=케이크,chocolate=초콜릿,ice cream=아이스크림,rice=밥,dumplings=만두,curry=카레,hamburger=햄버거,cheese=치즈,cookies=쿠키,pie=파이,seafood=해산물,pork=돼지고기,beef=소고기,vegetables=채소,eggs=달걀
fruit:apples=사과,strawberries=딸기,grapes=포도,peaches=복숭아,oranges=오렌지,watermelon=수박,bananas=바나나,persimmons=감,mangoes=망고,pears=배,fruit=과일
drink:coffee=커피,tea=차,wine=와인,beer=맥주,juice=주스,milk=우유,water=물,soju=소주,latte=라테,lemonade=레모네이드
place:paris=파리,london=런던,new york=뉴욕,tokyo=도쿄,kyoto=교토,seoul=서울,busan=부산,jeju=제주,italy=이탈리아,rome=로마,spain=스페인,france=프랑스,switzerland=스위스,hawaii=하와이,vietnam=베트남,thailand=태국,china=중국,japan=일본,canada=캐나다,australia=호주,germany=독일,turkey=튀르키예,greece=그리스,england=영국,america=미국,europe=유럽,korea=한국,singapore=싱가포르,taiwan=대만
nature:beach=바닷가,sea=바다,ocean=바다,mountain=산,mountains=산,river=강,lake=호수,forest=숲,park=공원,island=섬,stars=별,moon=달,sunset=석양,sunrise=일출,sky=하늘,countryside=시골
hobby:hiking=등산,reading=독서,cooking=요리,baking=베이킹,gardening=정원 가꾸기,swimming=수영,walking=걷기,running=달리기,dancing=춤,singing=노래,painting=그림 그리기,drawing=그리기,knitting=뜨개질,sewing=바느질,yoga=요가,pilates=필라테스,golf=골프,tennis=테니스,badminton=배드민턴,cycling=자전거 타기,fishing=낚시,camping=캠핑,photography=사진,traveling=여행,travelling=여행,writing=글쓰기,piano=피아노,guitar=기타,chess=체스,bowling=볼링,skiing=스키,meditation=명상,crossword=낱말 퍼즐,puzzles=퍼즐,calligraphy=서예
media:movies=영화,movie=영화,films=영화,dramas=드라마,drama=드라마,tv=텔레비전,books=책,book=책,novels=소설,novel=소설,poems=시,poetry=시,music=음악,songs=노래,song=노래,jazz=재즈,classical music=클래식 음악,trot=트로트,pop music=팝 음악,musicals=뮤지컬,concert=콘서트,museum=박물관,theater=극장,magazine=잡지,podcast=팟캐스트
animal:dog=강아지,dogs=강아지,puppy=강아지,cat=고양이,cats=고양이,kitten=새끼 고양이,birds=새,bird=새,rabbit=토끼,horse=말,turtle=거북이,hamster=햄스터,butterflies=나비,parrot=앵무새
flower:roses=장미,rose=장미,tulips=튤립,sunflowers=해바라기,hydrangeas=수국,lilies=백합,cherry blossoms=벚꽃,flowers=꽃,flower=꽃,plants=식물,plant=식물,trees=나무,tree=나무,orchids=난초,lavender=라벤더
wear:dress=드레스,shoes=신발,bag=가방,coat=코트,scarf=스카프,hat=모자,earrings=귀걸이,necklace=목걸이,ring=반지,jeans=청바지,jacket=재킷,skirt=치마,blouse=블라우스,sweater=스웨터,watch=시계,clothes=옷,makeup=화장,perfume=향수,hanbok=한복
color:red=빨간색,blue=파란색,green=초록색,yellow=노란색,white=흰색,black=검은색,pink=분홍색,purple=보라색,orange=주황색,brown=갈색,gray=회색,gold=금색,beige=베이지색,navy=남색
home:kitchen=부엌,living room=거실,bedroom=침실,bathroom=욕실,balcony=베란다,garden=정원,sofa=소파,bed=침대,window=창문,apartment=아파트,house=집,curtains=커튼,lamp=조명,table=식탁
sport:soccer=축구,football=축구,baseball=야구,basketball=농구,volleyball=배구,marathon=마라톤,figure skating=피겨 스케이팅,olympics=올림픽
vehicle:car=자동차,train=기차,bus=버스,subway=지하철,airplane=비행기,plane=비행기,bicycle=자전거,bike=자전거,taxi=택시,ship=배,boat=배,cruise=크루즈
`;
// 분류별 대답 틀과 이어 묻는 말 ({x}=낱말, {k}=한국어)
const TPL_RAW=`
food>I can almost smell {x} right now!|벌써 {k} 냄새가 나는 것 같아요!>Good {x} can fix a bad day.|맛있는 {k}은(는) 나쁜 하루도 고쳐 줘요.>You have great taste. I love {x}, too.|입맛이 훌륭하시네요. 저도 {k} 좋아해요.?Do you make it yourself?|직접 만드세요??Where can I find the best one?|어디가 제일 맛있어요??Is it spicy, sweet or salty?|매워요, 달아요, 짜요?
fruit>Fresh {x} are like little gifts.|신선한 {k}은(는) 작은 선물 같아요.>Now I want some {x}!|저도 {k}이(가) 먹고 싶어졌어요!?Which fruit do you like best in summer?|여름엔 어떤 과일이 제일 좋아요?
drink>{x} and good talk go well together.|{k}와(과) 좋은 대화는 잘 어울리죠.>I would join you for some {x}.|{k} 한잔 같이하고 싶네요.?When do you usually drink it?|보통 언제 마셔요??Do you like it hot or cold?|따뜻하게요, 차갑게요?
place>Ah, {x}! Just the name makes me want to pack.|아, {k}! 이름만 들어도 짐을 싸고 싶어요.>I have heard so many good things about {x}.|{k} 이야기는 좋은 말만 들었어요.>{x} must look beautiful in the evening.|{k}의 저녁은 정말 아름답겠어요.?Have you been there, or is it a dream?|가 보셨어요, 아니면 꿈꾸는 곳이에요??What would you do there first?|거기서 제일 먼저 뭘 하고 싶어요??Who would you take with you?|누구와 함께 가고 싶어요?
nature>The {x} always calms me down.|{k}은(는) 언제나 마음을 가라앉혀 줘요.>I could look at the {x} for hours.|{k}은(는) 몇 시간이고 볼 수 있어요.?When did you last go there?|마지막으로 간 게 언제예요??How does it make you feel?|어떤 기분이 들어요?
hobby>{x} is a lovely way to spend time.|{k}은(는) 시간을 보내는 멋진 방법이죠.>I admire people who enjoy {x}.|{k}을(를) 즐기는 분들이 멋져 보여요.>{x} must keep your heart young.|{k} 덕분에 마음이 젊으시겠어요.?How did you start?|어떻게 시작하셨어요??How often do you do it?|얼마나 자주 하세요??Do you do it alone or with friends?|혼자 하세요, 친구와 하세요?
media>A good story or a good tune stays with us.|좋은 이야기와 좋은 곡은 오래 남죠.>I get lost in {x} sometimes, too.|저도 가끔 {k}에 푹 빠져요.?Which one would you recommend to me?|저에게 하나 추천한다면요??What kind do you like best?|어떤 종류를 제일 좋아하세요??Did it make you laugh or cry?|웃음이 났어요, 눈물이 났어요?
animal>Oh, I have a soft spot for that one!|오, 저는 {k}에게 정말 약해요!>A {x} can make any day better.|{k}은(는) 어떤 날도 좋게 만들어 줘요.?Does it have a name?|이름이 있어요??What funny thing does it do?|어떤 재밌는 행동을 해요?
flower>{x} make a room smile.|{k}은(는) 방을 웃게 하죠.>I like to keep {x} near the window.|저는 창가에 {k}을(를) 두는 걸 좋아해요.?Do you grow any at home?|집에서 키우기도 하세요??Who would you give flowers to?|누구에게 꽃을 주고 싶어요?
wear>The right {x} can change your whole mood.|딱 맞는 {k} 하나가 기분을 바꿔 주죠.>I am sure your {x} suits you well.|{k}이(가) 분명 잘 어울릴 거예요.?What color is it?|무슨 색이에요??Where would you wear it?|어디에 입거나 하고 가고 싶어요?
color>{x} is a beautiful choice.|{k}은(는) 멋진 선택이에요.>I think {x} says a lot about a person.|{k}은(는) 그 사람에 대해 많은 걸 말해 주죠.?What does that color remind you of?|그 색은 무엇을 떠올리게 해요?
home>The {x} is the heart of a home for many people.|많은 사람에게 {k}은(는) 집의 중심이죠.>I can picture your {x} already.|벌써 {k}이(가) 그려지네요.?What would you like to change there?|거기서 바꾸고 싶은 게 있어요??What do you do there most?|거기서 주로 뭘 하세요?
sport>I always cheer too loudly for {x}!|저는 {k} 볼 때 응원 소리가 너무 커요!?Do you like to play or to watch?|하는 게 좋아요, 보는 게 좋아요?
vehicle>Going by {x} can be half the fun.|{k}(으)로 가는 길도 재미의 반이죠.?Where did you go?|어디에 가셨어요??Do you like long trips?|긴 여행을 좋아하세요?
`;
// 화제별 질문: 질문|번역|그렇다고 할 때 이어 묻기|번역|아니라고 할 때 반응|번역
const Q_RAW=`
#daily|일상|Daily life
What did you do this morning?|오늘 아침에 뭐 하셨어요?
Do you drink coffee every day?|매일 커피를 드세요?|How many cups do you drink?|몇 잔이나 드세요?|Then what do you drink instead?|그럼 대신 뭘 드세요?
Are you a morning person?|아침형 인간이세요?|What time do you get up?|몇 시에 일어나세요?|So you love the night! What do you do late at night?|밤을 좋아하시는군요! 밤늦게 뭘 하세요?
What is the first thing you do when you get home?|집에 오면 제일 먼저 뭘 하세요?
Did anything make you smile today?|오늘 웃을 일이 있었어요?|What was it?|뭐였는데요?|Let us find one. What is a small thing you like?|하나 찾아봐요. 좋아하는 작은 게 뭐예요?
Do you have any plans for the weekend?|주말 계획 있으세요?|Who will you spend it with?|누구와 보내세요?|A free weekend! How would you like to spend it?|자유로운 주말이네요! 어떻게 보내고 싶어요?
What do you do to relax?|쉴 때는 뭘 하세요?
What is your least favorite chore?|제일 하기 싫은 집안일은 뭐예요?
#food|음식|Food
What did you eat today?|오늘 뭐 드셨어요?
Can you cook well?|요리를 잘하세요?|What is your best dish?|제일 자신 있는 요리는요?|Same here! What would you like to learn to cook?|저도요! 어떤 요리를 배우고 싶어요?
Do you like spicy food?|매운 음식 좋아하세요?|What is the spiciest thing you have eaten?|제일 매웠던 음식은 뭐예요?|Then what taste do you like?|그럼 어떤 맛을 좋아하세요?
What food reminds you of your childhood?|어린 시절이 떠오르는 음식은 뭐예요?
Which Korean food should I try first?|제가 어떤 한국 음식부터 먹어 보면 좋을까요?
Do you have a favorite restaurant?|단골 식당이 있으세요?|What do you order there?|거기서 뭘 시키세요?|Do you prefer eating at home?|집에서 먹는 걸 더 좋아하세요?
What would you cook for a special guest?|특별한 손님에게 무슨 요리를 해 주고 싶어요?
#travel|여행|Travel
Where was your last trip?|마지막으로 어디 여행 가셨어요?
Have you ever traveled alone?|혼자 여행해 보셨어요?|How did it feel?|어떤 기분이었어요?|Would you like to try it someday?|언젠가 해 보고 싶으세요?
Do you like the sea or the mountains?|바다가 좋아요, 산이 좋아요?
What do you always pack in your bag?|가방에 꼭 챙기는 건 뭐예요?
If you had a free ticket, where would you fly?|공짜 표가 있다면 어디로 날아가고 싶으세요?
Did you ever get lost on a trip?|여행하다 길을 잃은 적 있으세요?|How did you find your way?|어떻게 길을 찾으셨어요?|You must be good with maps!|지도를 잘 보시나 봐요!
What souvenir do you like to buy?|어떤 기념품을 사는 걸 좋아하세요?
#family|가족·친구|Family & friends
Who do you talk to the most?|누구와 가장 많이 이야기하세요?
Do you have brothers or sisters?|형제자매가 있으세요?|Are you close to them?|가까운 사이예요?|Did you enjoy having your parents to yourself?|부모님을 독차지해서 좋으셨어요?
How did you meet your best friend?|제일 친한 친구는 어떻게 만나셨어요?
What do you like to do with your family?|가족과 뭘 하는 걸 좋아하세요?
Who makes you laugh the most?|누가 당신을 제일 많이 웃게 해요?
What is a kind thing someone did for you?|누군가 해 준 고마운 일이 있다면요?
#hobby|취미|Hobbies
What do you enjoy in your free time?|여가 시간엔 뭘 즐기세요?
Do you play any instruments?|악기를 연주하세요?|How long have you played it?|얼마나 오래 하셨어요?|Which one would you like to play?|어떤 악기를 해 보고 싶으세요?
Do you like to read?|책 읽는 거 좋아하세요?|What are you reading now?|지금은 뭘 읽으세요?|Do you prefer movies, then?|그럼 영화를 더 좋아하세요?
What new thing would you like to try this year?|올해 새로 해 보고 싶은 게 뭐예요?
Are you good with your hands?|손재주가 좋으세요?|What have you made?|뭘 만들어 보셨어요?|Me neither! I break everything.|저도요! 저는 다 망가뜨려요.
What did you love to play as a child?|어릴 때 뭘 하고 노는 걸 좋아하셨어요?
#music|음악·영화|Music & movies
What kind of music do you like?|어떤 음악을 좋아하세요?
Which song do you know by heart?|가사를 다 외우는 노래가 있으세요?
Have you seen any good movies lately?|최근에 좋은 영화 보셨어요?|What was it about?|무슨 내용이었어요?|What was the last movie you loved?|마지막으로 좋아했던 영화는요?
Do you cry easily at movies?|영화 보다 잘 우세요?|Which movie made you cry?|어떤 영화가 울렸어요?|You must be strong!|강하신가 봐요!
Who is your favorite singer or actor?|좋아하는 가수나 배우는 누구예요?
Would you rather go to a concert or a musical?|콘서트와 뮤지컬 중 어디에 가고 싶으세요?
#style|패션·쇼핑|Style & shopping
What do you like to wear on a normal day?|평소에 어떤 옷을 즐겨 입으세요?
Which color looks best on you?|어떤 색이 제일 잘 어울려요?
Do you enjoy shopping?|쇼핑 좋아하세요?|Do you shop online or in stores?|온라인으로요, 매장에서요?|Then who picks your clothes?|그럼 옷은 누가 골라 줘요?
What is the best gift you have ever received?|받은 선물 중 최고는 뭐였어요?
What is something you never leave home without?|외출할 때 꼭 챙기는 건 뭐예요?
Have you ever bought something you never used?|사 놓고 한 번도 안 쓴 물건이 있으세요?|Ha! What was it?|하하! 뭐였는데요?|You are a wise shopper.|현명한 소비자시네요.
#home|집·정원|Home & garden
Which spot in your home is your favorite?|집에서 제일 좋아하는 자리는 어디예요?
Do you have any plants at home?|집에 식물이 있으세요?|How do you take care of them?|어떻게 돌보세요?|Would you like to grow something?|뭔가 키워 보고 싶으세요?
What can you see from your window?|창밖으로 뭐가 보여요?
If you could add one room, what would it be?|방을 하나 더 만든다면 어떤 방일까요?
Do you like a quiet home or a busy one?|조용한 집이 좋아요, 북적이는 집이 좋아요?
What makes a house feel like home?|무엇이 집을 집답게 만들까요?
#memory|추억|Memories
What is one of your happiest memories?|가장 행복했던 기억 하나를 꼽는다면요?
What were you like as a child?|어릴 때 어떤 아이였어요?
Do you keep old photos or letters?|옛 사진이나 편지를 간직하세요?|Which one is the most special?|어떤 게 제일 특별해요?|Where do you keep your memories?|그럼 추억은 어디에 간직하세요?
Who was your favorite teacher?|제일 좋아한 선생님은 누구였어요?
What did you want to be when you were young?|어릴 때 꿈은 뭐였어요?
What year of your life would you live again?|인생에서 다시 살아 보고 싶은 해는 언제예요?
#dream|꿈·생각|Dreams & ideas
What would you do with a whole year off?|1년을 통째로 쉰다면 뭘 하고 싶으세요?
What are you proud of?|무엇이 자랑스러우세요?
Is there something you want to learn?|배우고 싶은 게 있으세요?|Why do you want to learn it?|왜 배우고 싶으세요?|What do you already do well?|이미 잘하는 건 뭐예요?
What does a good life mean to you?|좋은 삶이란 무엇일까요?
What would you tell your younger self?|젊은 시절의 자신에게 뭐라고 해 주고 싶어요?
If you opened a small shop, what would you sell?|작은 가게를 연다면 뭘 팔고 싶으세요?
What gives you courage?|무엇이 용기를 주나요?
Would you rather have more time or more money?|시간이 더 많은 게 좋아요, 돈이 더 많은 게 좋아요?
#season|날씨·계절|Weather & seasons
How is the weather today?|오늘 날씨 어때요?
Which season do you like best?|어느 계절을 제일 좋아하세요?
What do you do when it rains?|비가 오면 뭘 하세요?
Do you like snow?|눈 좋아하세요?|Did you ever build a snowman?|눈사람 만들어 보셨어요?|Too cold for you?|너무 추우세요?
What is the perfect day for a walk?|산책하기 완벽한 날은 어떤 날이에요?
`;
// 한국어로 말했을 때 알려 주는 영어 표현
export const KO2EN=[[/배고/,"I'm hungry."],[/목말/,"I'm thirsty."],[/피곤|힘들/,"I'm tired."],[/졸려|졸리/,"I'm sleepy."],[/아파|아프/,"I'm not feeling well."],[/슬프|슬퍼/,"I'm feeling sad."],[/행복|기뻐|기쁘/,"I'm happy."],[/좋아해|좋아요/,"I like it."],[/싫어/,"I don't like it."],[/사랑해/,"I love you."],[/고마|감사/,"Thank you."],[/미안|죄송/,"I'm sorry."],[/안녕히|잘 ?가|또 봐/,"Goodbye. See you again!"],[/안녕/,"Hello!"],[/반가/,"Nice to meet you."],[/모르겠|몰라/,"I don't know."],[/맛있/,"It's delicious."],[/예뻐|예쁘|아름/,"It's beautiful."],[/재밌|재미있/,"It's fun."],[/심심|지루/,"I'm bored."],[/바빠|바쁘/,"I'm busy."],[/추워|춥/,"I'm cold."],[/더워|덥/,"I'm hot."],[/여행/,"I want to travel."],[/영화/,"I like movies."],[/음악|노래/,"I like music."],[/커피/,"I want some coffee."],[/밥|점심|저녁|아침/,"Did you eat?"],[/친구/,"I met a friend."],[/가족/,"I love my family."],[/엄마|어머니/,"I miss my mom."],[/남편/,"My husband is at home."],[/아들/,"I have a son."],[/딸/,"I have a daughter."],[/강아지|개/,"I have a dog."],[/고양이/,"I have a cat."],[/쇼핑|샀/,"I went shopping."],[/비가|비 와/,"It's raining."],[/날씨/,"The weather is nice."],[/어려/,"It's difficult."],[/쉬/,"I want to rest."],[/뭐 ?해/,"What are you doing?"],[/어디/,"Where is it?"],[/얼마/,"How much is it?"],[/이름/,"What is your name?"],[/도와/,"Can you help me?"],[/다시/,"Could you say that again?"],[/네|응|그래/,"Yes."],[/아니/,"No."]];
const pair=s=>s.split('|').map(x=>x.trim());
export const INTENTS=INTENTS_RAW.trim().split('\n').map(l=>{const p=l.split(' ## ');return{re:new RegExp(p[0],'i'),r:p.slice(1).filter(x=>x[0]!=='?').map(pair),q:p.slice(1).filter(x=>x[0]==='?').map(x=>pair(x.slice(1)))}});
export const LEX=LEX_RAW.trim().split('\n').flatMap(l=>{const i=l.indexOf(':'),c=l.slice(0,i);return l.slice(i+1).split(',').map(e=>{const[w,k]=e.split('=');return{c,w,k,re:new RegExp('\\b'+w+(/[a-z]$/.test(w)?'(s|es)?':'')+'\\b','i')}})}).sort((a,b)=>b.w.length-a.w.length);
export const TPL={};for(const l of TPL_RAW.trim().split('\n')){const i=l.indexOf('>'),c=l.slice(0,i),parts=l.slice(i+1).split('>'),last=parts.pop(),m=last.search(/\?(?=[A-Z])/),qs=[];
  // 마지막 조각에는 대답 하나와 '?'로 시작하는 질문들이 함께 있다
  const head=last.slice(0,m);for(const x of last.slice(m+1).split(/\?\?(?=[A-Z])/))qs.push(pair(/\?$/.test(x)?x:x+'?'));TPL[c]={r:[...parts,head].map(pair),q:qs}}
export const BOTTOPICS=[];for(const l of Q_RAW.trim().split('\n')){const p=pair(l[0]==='#'?l.slice(1):l);if(l[0]==='#')BOTTOPICS.push({id:p[0],ko:p[1],en:p[2],q:[]});else BOTTOPICS.at(-1).q.push({q:[p[0],p[1]],y:p[2]?[p[2],p[3]]:null,n:p[4]?[p[4],p[5]]:null})}

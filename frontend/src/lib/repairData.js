/*
 * Static content of the repair guide page: the built-in sample guide (DATA)
 * and every translated string (UI). Each translated value is [English, हिंदी].
 */

export const DATA={
tin:{problem:['Roof gap detected','छत में छेद मिला'],
 opts:[
 {name:['Standard Solution','मानक समाधान'],sub:['Recommended • Waterproof tape, sealant & fasteners','सुझाया गया • वॉटरप्रूफ़ टेप, सीलेंट और पेंच'],extra:100,items:[[['Waterproof repair tape','वॉटरप्रूफ़ मरम्मत टेप'],['1 roll','1 रोल'],120],[['Compatible roof sealant','छत का सीलेंट'],['1 tube','1 ट्यूब'],180],[['Fasteners','पेंच'],['1 pack','1 पैक'],80]]},
 {name:['Cheaper Solution','सस्ता समाधान'],sub:['Low-cost • Reclaimed tarpaulin, bitumen & wire','कम लागत • पुरानी तिरपाल, डामर और तार'],extra:0,items:[[['Reclaimed tarpaulin','पुरानी तिरपाल'],['1 piece','1 टुकड़ा'],80],[['Bitumen','डामर'],['500 g','500 ग्राम'],70],[['Binding wire','बाँधने का तार'],['1 coil','1 गुच्छा'],40]]},
 {name:['Alternative Materials','वैकल्पिक सामग्री'],sub:['Reclaimed scrap tin, washers & gasket screws','पुराना टीन, वॉशर और गैस्केट पेंच'],extra:0,items:[[['Reclaimed scrap tin','पुराना टीन'],['1 sheet','1 चादर'],180],[['Gasket screws','गैस्केट पेंच'],['1 pack','1 पैक'],100],[['Rubber washers','रबर वॉशर'],['1 pack','1 पैक'],70]]}],
 steps:[['Inspect the damaged area','टूटे हिस्से की जाँच करें'],['Prepare the repair material','मरम्मत का सामान तैयार करें'],['Prepare the damaged surface','टूटी सतह को साफ़ और सूखा करें'],['Fit the patch, overlapping the gap by 15 cm','छेद से 15 सेमी आगे तक पैच लगाएँ'],['Fix on the raised ridges and seal every edge','उभरी धारियों पर पेंच कसें और किनारे सील करें'],['Pour water over it to check for leaks','पानी डालकर रिसाव जाँचें']]},
plastic:{problem:['Torn plastic sheet detected','फटी प्लास्टिक चादर मिली'],
 opts:[
 {name:['Standard Solution','मानक समाधान'],sub:['New tarpaulin, rope & tape','नई तिरपाल, रस्सी और टेप'],extra:50,items:[[['Heavy tarpaulin','मोटी तिरपाल'],['1 piece','1 टुकड़ा'],350],[['Nylon rope','नायलॉन रस्सी'],['10 m','10 मीटर'],80],[['Repair tape','मरम्मत टेप'],['1 roll','1 रोल'],70]]},
 {name:['Cheaper Solution','सस्ता समाधान'],sub:['Patch the tear with tape','टेप से फटा हिस्सा जोड़ें'],extra:0,items:[[['Repair tape','मरम्मत टेप'],['1 roll','1 रोल'],70],[['Offcut plastic','प्लास्टिक का टुकड़ा'],['1 piece','1 टुकड़ा'],30]]},
 {name:['Alternative Materials','वैकल्पिक सामग्री'],sub:['Old flex banner & rope','पुराना फ़्लेक्स बैनर और रस्सी'],extra:0,items:[[['Used flex banner','पुराना फ़्लेक्स बैनर'],['1 piece','1 टुकड़ा'],120],[['Nylon rope','नायलॉन रस्सी'],['10 m','10 मीटर'],80]]}],
 steps:[['Find every tear and loose corner','हर फटा हिस्सा और ढीला कोना देखें'],['Dry and wipe the sheet','चादर को पोंछकर सुखाएँ'],['Cut the patch wider than the tear','फटे हिस्से से बड़ा पैच काटें'],['Fix it on the outside, upper edge overlapping','बाहर से लगाएँ, ऊपरी किनारा ऊपर रखें'],['Tie down tightly so water runs off','कसकर बाँधें ताकि पानी बह जाए']]},
mud:{problem:['Wall crack detected','दीवार में दरार मिली'],
 opts:[
 {name:['Standard Solution','मानक समाधान'],sub:['Lime-stabilised mud plaster','चूना मिला मिट्टी प्लास्टर'],extra:60,items:[[['Lime','चूना'],['5 kg','5 किलो'],90],[['Sand','रेत'],['1 bag','1 बोरी'],80],[['Jute fibre','जूट का रेशा'],['1 bundle','1 गट्ठर'],50]]},
 {name:['Cheaper Solution','सस्ता समाधान'],sub:['Local soil & straw','स्थानीय मिट्टी और भूसा'],extra:0,items:[[['Local soil','स्थानीय मिट्टी'],['as needed','ज़रूरत भर'],0],[['Straw','भूसा'],['1 bundle','1 गट्ठर'],40]]},
 {name:['Alternative Materials','वैकल्पिक सामग्री'],sub:['Soil, cow dung & husk plaster','मिट्टी, गोबर और धान की भूसी'],extra:0,items:[[['Cow dung','गोबर'],['1 basket','1 टोकरी'],30],[['Rice husk','धान की भूसी'],['1 bag','1 बोरी'],60]]}],
 steps:[['Check how deep and wide the crack is','दरार की गहराई और चौड़ाई देखें'],['Scrape out loose mud','ढीली मिट्टी निकालें'],['Wet the crack lightly','दरार को हल्का गीला करें'],['Press the mix in, layer by layer','मिश्रण परत-दर-परत भरें'],['Smooth it and let it dry in shade','चिकना करें और छाँव में सूखने दें']]}
};
export const UI={
home:['Home','होम'],
tin:['Tin-sheet House','टीन की छत वाला घर'],plastic:['Plastic-sheet Shelter','प्लास्टिक की झोपड़ी'],mud:['Mud Hut','मिट्टी का घर'],
show:['Show Us What Needs Fixing','बताइए क्या ठीक करना है'],analyse:['Analyse My Problem','मेरी समस्या जाँचें'],
cur:['Your Current Structure','आपका मौजूदा घर'],exp:['Expected Repaired Structure','मरम्मत के बाद'],orig:['Original','पहले'],rep:['Repaired','मरम्मत के बाद'],
pick:['Select Repair Option','मरम्मत का तरीका चुनें'],mats:['Materials Required','ज़रूरी सामान'],budget:['Your Estimated Repair Budget','अनुमानित खर्च'],
mc:['Material cost:','सामान का खर्च:'],tc:['Tools and additional expenses:','औज़ार और अन्य खर्च:'],tot:['Total estimated expense:','कुल अनुमानित खर्च:'],
proc:['Step-by-Step Repair Procedure','मरम्मत के चरण'],
safe:['Do not climb on a wet, rusty or weak roof. Never stand on the sheets between supports, and keep someone with you.','गीली, जंग लगी या कमज़ोर छत पर न चढ़ें। सहारों के बीच चादर पर खड़े न हों और किसी को साथ रखें।'],
drag:['Drag to rotate','घुमाने के लिए खींचें'],
sample:['Sample photo and guide. Prices are estimates and vary by area.','नमूना फ़ोटो और जानकारी। दाम जगह के हिसाब से बदलते हैं।'],
own:['Your photo is added. This prototype cannot detect damage yet, so the guide below is a sample.','आपकी फ़ोटो जुड़ गई। यह नमूना अभी खराबी नहीं पहचान सकता, नीचे की जानकारी उदाहरण है।']
};

/* strings added for the backend-connected flow: [English, हिंदी] */
Object.assign(UI,{
own:['Your photo is added. Press “Analyse My Problem” to find the damage. Until then the guide below is a sample.','आपकी फ़ोटो जुड़ गई। खराबी जानने के लिए “मेरी समस्या जाँचें” दबाएँ। तब तक नीचे की जानकारी नमूना है।'],
busy:['Analysing…','जाँच हो रही है…'],
loc:['Your village or town (helps find local prices)','आपका गाँव या शहर (स्थानीय दाम खोजने के लिए)'],
locph:['e.g. Patna, Bihar','जैसे पटना, बिहार'],
stRead:['1. Reading photo','1. फ़ोटो की जाँच'],stPlan:['2. Repair options','2. मरम्मत के तरीके'],stPrice:['3. Prices & cost','3. दाम और खर्च'],stModel:['4. 3D preview','4. 3D मॉडल'],
needPhoto:['Please add a photo of the damage first.','पहले खराबी की फ़ोटो जोड़ें।'],
badType:['Please choose a JPEG, PNG or WEBP photo.','कृपया JPEG, PNG या WEBP फ़ोटो चुनें।'],
tooBig:['This photo is too large (limit 8 MB). Please choose a smaller one.','यह फ़ोटो बहुत बड़ी है (सीमा 8 MB)। कृपया छोटी फ़ोटो चुनें।'],
netErr:['Cannot reach the Aashray server. Check your internet connection and try again.','Aashray सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचकर फिर कोशिश करें।'],
timeoutErr:['The server took too long to answer. Please try again.','सर्वर ने जवाब देने में बहुत देर लगाई। कृपया फिर कोशिश करें।'],
srvErr:['The server could not finish this step','सर्वर यह चरण पूरा नहीं कर सका'],
noPlan:['The repair options could not be prepared. Press “Analyse My Problem” to try again.','मरम्मत के तरीके तैयार नहीं हो सके। फिर कोशिश करने के लिए “मेरी समस्या जाँचें” दबाएँ।'],
assess:['What we found in your photo','आपकी फ़ोटो में क्या मिला'],
proFlag:['A trained person should inspect this home.','किसी जानकार कारीगर या इंजीनियर से इस घर की जाँच करवाएँ।'],
warns:['Safety warnings','सुरक्षा चेतावनी'],
unknown:['Cannot be judged from the photo','फ़ोटो से पता नहीं चल सकता'],
noDamage:['No visible damage was found in this photo.','इस फ़ोटो में कोई दिखने वाली खराबी नहीं मिली।'],
pending:['Preparing repair options…','मरम्मत के तरीके तैयार हो रहे हैं…'],
needPro:['Professional help needed','विशेषज्ञ की मदद ज़रूरी है'],
safeNow:['What you can do safely now','अभी सुरक्षित रूप से क्या करें'],
why:['Why','क्यों'],
noDiy:['No do-it-yourself repair is suggested for this problem.','इस समस्या के लिए खुद मरम्मत करने की सलाह नहीं दी गई है।'],
sev:{low:['Low','कम'],medium:['Medium','मध्यम'],high:['High','ज़्यादा'],critical:['Critical','गंभीर']},
aff:{very_low_cost:['Very low cost','बहुत कम खर्च'],low_cost:['Low cost','कम खर्च'],moderate_cost:['Moderate cost','मध्यम खर्च']},
diff:{easy:['Easy','आसान'],moderate:['Moderate','मध्यम'],professional:['Professional','विशेषज्ञ']},
cautions:['Safety precautions','सावधानियाँ'],limits:['Limitations','सीमाएँ'],
priceWait:['Researching prices…','दाम खोजे जा रहे हैं…'],
priceNone:['Price not found','दाम नहीं मिला'],
priceFail:['Prices could not be researched, so costs are not shown.','दाम नहीं खोजे जा सके, इसलिए खर्च नहीं दिखाया गया।'],
priceWeb:['Prices were researched on the web by AI (Gemini). They are guides, not shop quotes.','AI (Gemini) ने वेब पर दाम खोजे हैं। ये अनुमान हैं, दुकान का भाव नहीं।'],
priceEst:['Prices are AI estimates, not live quotes.','दाम AI के अनुमान हैं, असली भाव नहीं।'],
partial:['Some prices were not found, so this total is incomplete.','कुछ दाम नहीं मिले, इसलिए यह कुल खर्च अधूरा है।'],
unitMix:['Unit of quantity and price differ – check with the shop.','मात्रा और दाम की इकाई अलग है – दुकान पर पूछ लें।'],
notIncl:['Not included','शामिल नहीं'],
costNote:['Material cost only. Labour, transport and tools are not included.','केवल सामान का खर्च। मज़दूरी, ढुलाई और औज़ार शामिल नहीं हैं।'],
srcs:['Price sources','दाम के स्रोत'],
liveNote:['Based on your photo. AI guidance is not an engineer’s inspection.','आपकी फ़ोटो पर आधारित। AI की सलाह इंजीनियर की जाँच नहीं है।'],
geoOk:['The 3D model shows the damage found in your photo and the recommended repair.','3D मॉडल में आपकी फ़ोटो में मिली खराबी और सुझाई गई मरम्मत दिखती है।'],
geoWait:['Preparing the 3D view of your damage…','आपकी खराबी का 3D दृश्य तैयार हो रहा है…'],
geoFail:['The 3D view of your damage could not be prepared, so a plain model is shown.','आपकी खराबी का 3D दृश्य तैयार नहीं हो सका, इसलिए सादा मॉडल दिखाया गया है।'],
geoNone:['No safe 3D view of this damage could be made, so a plain model is shown.','इस खराबी का सुरक्षित 3D दृश्य नहीं बन सका, इसलिए सादा मॉडल दिखाया गया है।'],
geoType:['A 3D model is not available for this type of house, so a plain model is shown.','इस तरह के घर का 3D मॉडल उपलब्ध नहीं है, इसलिए सादा मॉडल दिखाया गया है।'],
aiEn:['AI-written details are shown in English.','AI द्वारा लिखा विवरण अंग्रेज़ी में दिखाया गया है।'],
photoCap:['Your photo','आपकी फ़ोटो'],
trWait:['Translating the AI-written details into Hindi…','AI द्वारा लिखा विवरण हिंदी में बदला जा रहा है…'],
trFail:['The AI-written details could not be translated, so they are shown in English.','AI द्वारा लिखा विवरण हिंदी में नहीं बदल सका, इसलिए अंग्रेज़ी में दिखाया गया है।'],
trRetry:['Try translating again','फिर से अनुवाद करें'],
rupees:['rupees','रुपये'],to:['to','से'],
problemW:['Problem','समस्या'],optionW:['Option','विकल्प'],stepsW:['Steps','चरण'],
sevW:['Severity','गंभीरता'],estCost:['Estimated cost','अनुमानित खर्च'],quantity:['Quantity','मात्रा'],
overallSafe:['Overall safety note','कुल सुरक्षा सूचना'],aboutRead:['Aashray helps families repair their own homes with low-cost materials. This is a prototype. Photo analysis, repair advice and prices are generated by AI and are not an engineer’s inspection.','आश्रय परिवारों को कम खर्च के सामान से अपना घर खुद ठीक करने में मदद करता है। यह एक प्रोटोटाइप है। फ़ोटो की जाँच, मरम्मत की सलाह और दाम AI से बने हैं और इंजीनियर की जाँच नहीं हैं।'],
htype:{tin_sheet_house:['Tin-sheet house','टीन की छत वाला घर'],plastic_sheet_shelter:['Plastic-sheet shelter','प्लास्टिक की झोपड़ी'],mud_house:['Mud house','मिट्टी का घर'],brick_house:['Brick house','ईंट का घर'],concrete_house:['Concrete house','कंक्रीट का घर'],other:['Other type of house','दूसरी तरह का घर'],uncertain:['House type not certain','घर का प्रकार स्पष्ट नहीं']}
});


/* backend housing_type -> the three houses the 3D viewer can draw */
export const HOUSE_OF = { tin_sheet_house: 'tin', plastic_sheet_shelter: 'plastic', mud_house: 'mud' };

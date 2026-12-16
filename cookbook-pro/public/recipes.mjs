import {EXTRA_RECIPES} from './extra-recipes.mjs';
export const RECIPES=[
  {
    "id": "tofu",
    "title": "家常豆腐",
    "aliases": [
      "煎豆腐"
    ],
    "data": {
      "category": "家常菜",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 10,
      "minutes": 12,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "老豆腐",
          "quantity": 350,
          "unit": "克"
        },
        {
          "name": "青椒",
          "quantity": 1,
          "unit": "个"
        },
        {
          "name": "红椒",
          "quantity": 0.5,
          "unit": "个"
        },
        {
          "name": "干木耳",
          "quantity": 8,
          "unit": "克"
        },
        {
          "name": "大蒜",
          "quantity": 3,
          "unit": "瓣"
        }
      ],
      "seasonings": "油25毫升、生抽15毫升、蚝油10毫升、老抽3毫升、糖3克、淀粉5克、水100毫升、盐按需",
      "steps": [
        "木耳冷水泡软后洗净，及时使用；豆腐切1厘米厚三角片，青红椒切块，蒜切末。",
        "生抽、蚝油、老抽、糖、淀粉和水调匀备用。",
        "中火热锅放20毫升油，豆腐每面煎2–3分钟至金黄，盛出。",
        "余油中火炒蒜20秒，下木耳青红椒翻炒2分钟。",
        "倒回豆腐与料汁，中火煮2–3分钟至木耳熟透，豆腐入味。",
        "试味补盐，大火收汁约30秒，酱汁挂住豆腐即出锅。"
      ],
      "notes": "木耳不要长时间室温浸泡。酱汁过浓可补少量水。",
      "tags": "内置菜谱",
      "templateId": "tofu"
    }
  },
  {
    "id": "tomato",
    "title": "番茄炒蛋",
    "aliases": [
      "西红柿炒鸡蛋",
      "番茄炒鸡蛋",
      "西红柿炒蛋"
    ],
    "data": {
      "category": "快手菜",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 5,
      "minutes": 8,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "西红柿",
          "quantity": 2,
          "unit": "个"
        },
        {
          "name": "鸡蛋",
          "quantity": 3,
          "unit": "个"
        },
        {
          "name": "小葱",
          "quantity": 1,
          "unit": "根"
        }
      ],
      "seasonings": "油20毫升、盐2克、糖可选2克",
      "steps": [
        "番茄切块，鸡蛋加1克盐打散。",
        "中火热油，炒蛋约1分钟至凝固，盛出。",
        "少油中火炒番茄2–3分钟至出汁。",
        "加余盐和可选糖，倒回鸡蛋炒30–60秒至熟透，撒葱出锅。"
      ],
      "notes": "鸡蛋先盛出避免过老。",
      "tags": "内置菜谱",
      "templateId": "tomato"
    }
  },
  {
    "id": "potato",
    "title": "酸辣土豆丝",
    "aliases": [
      "醋溜土豆丝",
      "炒土豆丝"
    ],
    "data": {
      "category": "下饭菜",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 10,
      "minutes": 5,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "土豆",
          "quantity": 300,
          "unit": "克"
        },
        {
          "name": "大蒜",
          "quantity": 2,
          "unit": "瓣"
        },
        {
          "name": "干辣椒",
          "quantity": 2,
          "unit": "个"
        }
      ],
      "seasonings": "油15毫升、醋15毫升、盐2克",
      "steps": [
        "土豆切丝，冲洗淀粉，沥干。",
        "中火热油炒蒜和干辣椒20秒。",
        "大火炒土豆丝2分钟，加醋和盐再炒1–2分钟。",
        "土豆丝熟而脆即出锅。"
      ],
      "notes": "不吃辣可去掉干辣椒。",
      "tags": "内置菜谱",
      "templateId": "potato"
    }
  },
  {
    "id": "greens",
    "title": "蒜蓉青菜",
    "aliases": [
      "清炒青菜",
      "炒青菜"
    ],
    "data": {
      "category": "素菜",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 5,
      "minutes": 4,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "小青菜",
          "quantity": 300,
          "unit": "克"
        },
        {
          "name": "大蒜",
          "quantity": 3,
          "unit": "瓣"
        }
      ],
      "seasonings": "油15毫升、盐2克",
      "steps": [
        "青菜洗净沥干，蒜切末。",
        "中火炒蒜15秒。",
        "大火先炒菜梗1分钟，再炒菜叶1–2分钟。",
        "加盐炒匀，菜梗熟透、叶片鲜绿即出锅。"
      ],
      "notes": "按菜梗厚度调整时间。",
      "tags": "内置菜谱",
      "templateId": "greens"
    }
  },
  {
    "id": "mapo",
    "title": "麻婆豆腐",
    "aliases": [
      "肉末豆腐"
    ],
    "data": {
      "category": "下饭菜",
      "cuisine": "川菜",
      "servings": 2,
      "prep": 8,
      "minutes": 12,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "嫩豆腐",
          "quantity": 400,
          "unit": "克"
        },
        {
          "name": "猪肉末",
          "quantity": 80,
          "unit": "克"
        },
        {
          "name": "大蒜",
          "quantity": 2,
          "unit": "瓣"
        },
        {
          "name": "小葱",
          "quantity": 1,
          "unit": "根"
        }
      ],
      "seasonings": "油20毫升、豆瓣酱15克、生抽5毫升、花椒粉1克、淀粉5克、水150毫升",
      "steps": [
        "豆腐切块焯1分钟，淀粉加水调开。",
        "中火炒肉末2–3分钟至变色炒散。",
        "加蒜和豆瓣酱炒30秒，加水和生抽煮开。",
        "下豆腐小火煮5分钟，确认肉末熟透。",
        "倒水淀粉轻推，煮沸收浓1分钟，撒花椒粉葱花出锅。"
      ],
      "notes": "豆瓣酱偏咸，先试味。",
      "tags": "内置菜谱",
      "templateId": "mapo"
    }
  },
  {
    "id": "pork-pepper",
    "title": "青椒炒肉丝",
    "aliases": [
      "青椒肉丝",
      "辣椒炒肉"
    ],
    "data": {
      "category": "荤菜",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 10,
      "minutes": 7,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "猪里脊",
          "quantity": 200,
          "unit": "克"
        },
        {
          "name": "青椒",
          "quantity": 2,
          "unit": "个"
        },
        {
          "name": "大蒜",
          "quantity": 2,
          "unit": "瓣"
        }
      ],
      "seasonings": "生抽15毫升、料酒10毫升、淀粉5克、油20毫升、盐按需",
      "steps": [
        "肉切丝，加一半生抽、料酒、淀粉腌5分钟，青椒切丝。",
        "中大火炒肉丝2–3分钟至熟，盛出。",
        "余油炒蒜20秒，大火炒青椒2分钟。",
        "回锅肉丝，加入余生抽炒1分钟，确认熟透，试味出锅。"
      ],
      "notes": "生熟刀板分开。",
      "tags": "内置菜谱",
      "templateId": "pork-pepper"
    }
  },
  {
    "id": "chicken",
    "title": "宫保鸡丁",
    "aliases": [
      "宫爆鸡丁"
    ],
    "data": {
      "category": "荤菜",
      "cuisine": "川菜",
      "servings": 2,
      "prep": 12,
      "minutes": 10,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "鸡腿肉",
          "quantity": 250,
          "unit": "克"
        },
        {
          "name": "花生米",
          "quantity": 30,
          "unit": "克"
        },
        {
          "name": "黄瓜",
          "quantity": 0.5,
          "unit": "根"
        },
        {
          "name": "大葱",
          "quantity": 1,
          "unit": "根"
        },
        {
          "name": "干辣椒",
          "quantity": 2,
          "unit": "个"
        }
      ],
      "seasonings": "生抽15毫升、醋10毫升、糖8克、料酒10毫升、淀粉5克、油20毫升",
      "steps": [
        "鸡肉切丁加料酒、少量生抽和淀粉拌匀，黄瓜葱切丁。",
        "余生抽、醋、糖加少量水调汁。",
        "中大火炒鸡丁4–5分钟至中心熟透，盛出。",
        "中火炒干辣椒葱20秒，加黄瓜炒1分钟。",
        "回锅鸡丁倒料汁炒1–2分钟至挂汁，放熟花生出锅。"
      ],
      "notes": "鸡肉中心至少74°C；花生过敏者勿食。",
      "tags": "内置菜谱",
      "templateId": "chicken"
    }
  },
  {
    "id": "wings",
    "title": "可乐鸡翅",
    "aliases": [
      "可乐翅中"
    ],
    "data": {
      "category": "荤菜",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 8,
      "minutes": 25,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "鸡翅中",
          "quantity": 500,
          "unit": "克"
        },
        {
          "name": "生姜",
          "quantity": 10,
          "unit": "克"
        },
        {
          "name": "可乐",
          "quantity": 250,
          "unit": "毫升"
        }
      ],
      "seasonings": "油10毫升、生抽15毫升、老抽5毫升、料酒10毫升",
      "steps": [
        "鸡翅吸干水分，姜切片。",
        "中火少油煎鸡翅两面各2–3分钟。",
        "加姜片、料酒、生抽、老抽和可乐。",
        "煮开转中小火焖15–20分钟，翻面，中心至少74°C。",
        "开盖大火收汁约2分钟，酱汁浓稠即出锅。"
      ],
      "notes": "注意糖分易焦。",
      "tags": "内置菜谱",
      "templateId": "wings"
    }
  },
  {
    "id": "pork",
    "title": "红烧肉",
    "aliases": [
      "红烧五花肉"
    ],
    "data": {
      "category": "炖菜",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 15,
      "minutes": 65,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "五花肉",
          "quantity": 500,
          "unit": "克"
        },
        {
          "name": "生姜",
          "quantity": 15,
          "unit": "克"
        },
        {
          "name": "大葱",
          "quantity": 1,
          "unit": "根"
        }
      ],
      "seasonings": "生抽25毫升、老抽8毫升、料酒20毫升、冰糖15克、八角1个、热水适量",
      "steps": [
        "五花肉切块冷水加姜和料酒煮沸撇沫，捞出。",
        "中火煸肉5分钟出油。",
        "加冰糖、姜葱、八角、生抽老抽炒匀，倒热水没过肉。",
        "小火炖45–60分钟至软烂熟透。",
        "中大火收汁3–5分钟，试味出锅。"
      ],
      "notes": "按实际软烂程度调整。",
      "tags": "内置菜谱",
      "templateId": "pork"
    }
  },
  {
    "id": "soup",
    "title": "番茄蛋花汤",
    "aliases": [
      "西红柿鸡蛋汤",
      "番茄鸡蛋汤"
    ],
    "data": {
      "category": "汤类",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 5,
      "minutes": 10,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "西红柿",
          "quantity": 2,
          "unit": "个"
        },
        {
          "name": "鸡蛋",
          "quantity": 2,
          "unit": "个"
        },
        {
          "name": "小葱",
          "quantity": 1,
          "unit": "根"
        }
      ],
      "seasonings": "油5毫升、盐2克、香油3毫升、水600毫升",
      "steps": [
        "番茄切块，蛋打散。",
        "中火炒番茄2分钟。",
        "加水煮开，中火煮3分钟，加盐。",
        "保持微沸淋蛋液，约1分钟凝固，熟透关火，加葱香油。"
      ],
      "notes": "不要猛烈搅拌蛋花。",
      "tags": "内置菜谱",
      "templateId": "soup"
    }
  },
  {
    "id": "egg",
    "title": "蒸水蛋",
    "aliases": [
      "鸡蛋羹",
      "蒸蛋",
      "水蒸蛋"
    ],
    "data": {
      "category": "早餐",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 5,
      "minutes": 12,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "鸡蛋",
          "quantity": 2,
          "unit": "个"
        },
        {
          "name": "温水",
          "quantity": 150,
          "unit": "毫升"
        }
      ],
      "seasonings": "盐1克、生抽5毫升、香油3毫升",
      "steps": [
        "打散蛋加温水盐搅匀撇泡。",
        "倒耐热碗，盖耐热盘防水滴。",
        "水开后中小火蒸10–12分钟。",
        "蛋羹中心凝固无生蛋液即关火，淋生抽香油。"
      ],
      "notes": "碗深与火力影响时间。",
      "tags": "内置菜谱",
      "templateId": "egg"
    }
  },
  {
    "id": "rice",
    "title": "蛋炒饭",
    "aliases": [
      "鸡蛋炒饭"
    ],
    "data": {
      "category": "主食",
      "cuisine": "中式家常",
      "servings": 2,
      "prep": 5,
      "minutes": 8,
      "difficulty": "简单",
      "ingredients": [
        {
          "name": "熟米饭",
          "quantity": 300,
          "unit": "克"
        },
        {
          "name": "鸡蛋",
          "quantity": 2,
          "unit": "个"
        },
        {
          "name": "小葱",
          "quantity": 1,
          "unit": "根"
        }
      ],
      "seasonings": "油15毫升、盐2克、生抽5毫升",
      "steps": [
        "用新煮或及时冷藏保存的米饭，打散蛋。",
        "中火热油炒蛋1分钟。",
        "中大火下米饭炒散3–4分钟至充分热透。",
        "加盐生抽炒1分钟，撒葱出锅。"
      ],
      "notes": "不要用室温放置过久的米饭。",
      "tags": "内置菜谱",
      "templateId": "rice"
    }
  },
  ...EXTRA_RECIPES
];

export const norm=s=>String(s??'').replace(/[\s，。！？、,.!?：:]/g,'').toLowerCase();
export function findRecipe(question,personal=[],catalog=RECIPES){
 const q=norm(question);if(!q)return null;
 const choices=[...personal.map(r=>({...r,personal:true,aliases:[]})),...catalog];
 const matches=choices.flatMap(r=>[r.title,...(r.aliases||[])].map(n=>({r,n:norm(n)}))).filter(x=>x.n&&(q===x.n||q.includes(x.n)));
 matches.sort((a,b)=>Number(q===b.n)-Number(q===a.n)||b.n.length-a.n.length||Number(!!b.r.personal)-Number(!!a.r.personal));
 return matches[0]?.r||null;
}
export function searchRecipes(query='',category=''){
 const q=norm(query);return RECIPES.filter(r=>(!category||r.data.category===category)&&(!q||norm([r.title,...r.aliases,...r.data.ingredients.map(i=>i.name)].join(' ')).includes(q)));
}
export function stockSuggestions(stock=[],personal=[],hidden=new Set(),catalog=RECIPES){
 const names=new Set(stock.filter(x=>Number(x.data?.quantity)>0).map(x=>norm(x.title)));
 return [...personal.map(r=>({...r,personal:true})),...catalog.filter(r=>!hidden.has(r.id))].map(r=>({r,matched:(r.data.ingredients||[]).filter(i=>names.has(norm(i.name))).length,total:(r.data.ingredients||[]).length})).filter(x=>x.matched>0&&x.total>0).sort((a,b)=>b.matched/b.total-a.matched/a.total||b.matched-a.matched).slice(0,4);
}

export function cuisineName(value){
 const name=String(value??'').trim();
 if(!name||name.length>40||/[\u0000-\u001f\u007f]/.test(name))throw Error('请输入1至40个字符的菜系名称');
 return name;
}
export function catalogWithCuisines(base=RECIPES,overrides={}){
 return base.map(r=>{
  const name=Object.hasOwn(overrides||{},r.id)?overrides[r.id]:null;
  return typeof name==='string'&&name.trim()&&name.length<=40?{...r,data:{...r.data,cuisine:name}}:r;
 });
}
export function moveTemplateCuisine(data,id,target,base=RECIPES){
 const original=base.find(r=>r.id===id);if(!original)throw Error('找不到菜谱');
 const name=cuisineName(target);
 const overrides={...(data?.cuisineOverrides||{})};
 if(name===original.data.cuisine)delete overrides[id];else overrides[id]=name;
 return {...(data||{}),cuisineOverrides:overrides};
}

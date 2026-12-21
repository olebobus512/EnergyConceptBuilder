use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    time::{SystemTime, UNIX_EPOCH},
};
use uuid::Uuid;
pub fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
macro_rules! record{
 ($name:ident {$($key:ident:$ty:ty),*})=>{
 #[derive(Clone,Default,Debug,Serialize,Deserialize,PartialEq)]
 #[serde(deny_unknown_fields)]
 pub struct $name {$(pub $key:$ty),*}
 }}
record!(Meta {
    id: Uuid,
    name: String,
    description: String,
    engine: String,
    version: String,
    dimension: String,
    genre: String,
    platforms: String,
    mode: String,
    units: String,
    template: String,
    cover: Option<Uuid>
});
record!(Field {
    id: Uuid,
    group: String,
    name: String,
    kind: String,
    value: String,
    description: String,
    required: bool
});
record!(Link {
    kind: String,
    target: Uuid
});
record!(Item{id:Uuid,target:Option<Uuid>,kind:String,label:String,x:f64,y:f64,w:f64,h:f64,angle:f64,layer:String,color:String,properties:BTreeMap<String,String>});
record!(Rule{id:Uuid,name:String,event:String,variable:Option<Uuid>,op:String,threshold:f64,delta:f64,from:String,to:String,description:String});
record!(Entity{id:Uuid,name:String,kind:String,parent:Option<Uuid>,description:String,color:String,star:bool,status:String,owner:String,created:u64,modified:u64,fields:Vec<Field>,links:Vec<Link>,items:Vec<Item>,rules:Vec<Rule>,file:String,rt:String,antt:String});
record!(Project{meta:Meta,entities:Vec<Entity>});
impl Entity {
    pub fn new(name: &str, kind: &str, parent: Option<Uuid>) -> Self {
        Self {
            id: Uuid::new_v4(),
            name: name.into(),
            kind: kind.into(),
            parent,
            color: "#f2cd65".into(),
            status: "Draft".into(),
            created: now(),
            modified: now(),
            ..Default::default()
        }
    }
    pub fn folder(&self) -> &'static str {
        match self.kind.as_str() {
            "Category" => "Categories",
            "Map" => "Maps",
            "UI" => "Interfaces",
            "Asset" => "Assets",
            "Logic" => "Logic",
            "Document" => "Documentation",
            _ => "Objects",
        }
    }
}
impl Project {
    pub fn get(&self, id: Uuid) -> Option<&Entity> {
        self.entities.iter().find(|e| e.id == id)
    }
    pub fn descendants(&self, id: Uuid) -> Vec<Uuid> {
        let mut out = vec![id];
        let mut i = 0;
        while i < out.len() {
            let current = out[i];
            for e in &self.entities {
                if e.parent == Some(current) && !out.contains(&e.id) {
                    out.push(e.id)
                }
            }
            i += 1;
        }
        out
    }
    pub fn inherited(&self, e: &Entity) -> BTreeMap<String, &Field> {
        let mut result = BTreeMap::new();
        let mut parent = e.parent;
        while let Some(p) = parent.and_then(|id| self.get(id)) {
            for f in &p.fields {
                if f.group == "Properties" {
                    result.entry(f.name.clone()).or_insert(f);
                }
            }
            parent = p.parent;
        }
        result
    }
}

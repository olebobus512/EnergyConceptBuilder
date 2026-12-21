use crate::model::*;
use anyhow::Result;
use std::{fs, path::Path};
use uuid::Uuid;
fn number(name: &str, value: &str) -> Field {
    Field {
        id: Uuid::new_v4(),
        name: name.into(),
        value: value.into(),
        group: "Variables".into(),
        kind: "Integer".into(),
        required: true,
        ..Default::default()
    }
}
fn place(
    target: Option<Uuid>,
    kind: &str,
    label: &str,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    color: &str,
) -> Item {
    Item {
        id: Uuid::new_v4(),
        target,
        kind: kind.into(),
        label: label.into(),
        x,
        y,
        w,
        h,
        color: color.into(),
        layer: "Ground".into(),
        ..Default::default()
    }
}
pub fn populate(p: &mut Project, root: &Path) -> Result<()> {
    let world = Entity::new("World", "Category", None);
    let systems = Entity::new("Systems", "Category", None);
    let mut goods = Entity::new("Items", "Category", None);
    goods.fields.push(Field {
        group: "Properties".into(),
        ..number("Price", "10")
    });
    let mut player = Entity::new("Player", "Character", Some(world.id));
    let mut shop = Entity::new("Shop", "Object", Some(world.id));
    let mut inv = Entity::new("Inventory", "Logic", Some(systems.id));
    let mut wallet = Entity::new("Balance", "Logic", Some(systems.id));
    let mut screen = Entity::new("Shop screen", "UI", None);
    let mut map = Entity::new("Market square", "Map", Some(world.id));
    let mut key = Entity::new("Brass key", "Object", Some(goods.id));
    let food = Entity::new("Apple", "Object", Some(goods.id));
    let mut art = Entity::new("Key.svg", "Asset", None);
    art.file = format!("Assets/Files/{}.svg", art.id);
    fs::write(
        root.join(&art.file),
        r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#433626"/><path d="M52 77L99 30m-10 10 11 11m-25 3 9 9" fill="none" stroke="#f2cd65" stroke-width="12"/><circle cx="41" cy="87" r="18" stroke="#f2cd65" fill="none" stroke-width="12"/></svg>"##,
    )?;
    key.links.push(Link {
        kind: "Uses Asset".into(),
        target: art.id,
    });
    player.description = format!("Carries [[{}]] and owns [[{}]].", inv.id, wallet.id);
    shop.description = format!(
        "## Purchase\nOpen [[{}]]. Check capacity in [[{}]] and funds in [[{}]] before transferring [[{}]] or [[{}]].\n\n> If either check fails, leave both counters unchanged.",
        screen.id, inv.id, wallet.id, key.id, food.id
    );
    shop.links.push(Link {
        kind: "Opens".into(),
        target: screen.id,
    });
    for (e, var, start, op, limit, delta) in [
        (&mut inv, "Count", "2", "<", 8., 1.),
        (&mut wallet, "Coins", "50", ">=", 10., -10.),
    ] {
        let f = number(var, start);
        let ev = Field {
            group: "Events".into(),
            name: "Purchase".into(),
            kind: "String".into(),
            id: Uuid::new_v4(),
            ..Default::default()
        };
        e.rules.push(Rule {
            id: Uuid::new_v4(),
            name: "Purchase".into(),
            event: ev.name.clone(),
            variable: Some(f.id),
            op: op.into(),
            threshold: limit,
            delta,
            ..Default::default()
        });
        e.fields = vec![
            f,
            ev,
            Field {
                group: "Tests".into(),
                kind: "String".into(),
                id: Uuid::new_v4(),
                name: "Boundary".into(),
                value: if delta > 0. { "8 → 8" } else { "9 → 9" }.into(),
                ..Default::default()
            },
        ];
        e.antt = "pub from Rattle.core.specs.Lemmas.Auto use auto as default_tactic".into();
    }
    inv.rt="#[total]\npub fn insert(count: u8) -> u8\n    requires { count < 8 }\n    ensures { result < 9 }\n{ count + 1 }".into();
    wallet.rt="#[total]\npub fn spend(coins: u8) -> u8\n    requires { 9 < coins }\n    ensures { result + 10 ≡ coins }\n{ coins - 10 }".into();
    map.items = vec![
        place(None, "Zone", "MARKET", 80., 80., 560., 360., "#395b50"),
        place(
            Some(shop.id),
            "Instance",
            "Shop",
            360.,
            160.,
            160.,
            100.,
            "#f2cd65",
        ),
        place(
            Some(player.id),
            "Spawn",
            "Player",
            160.,
            300.,
            86.,
            52.,
            "#8cccf2",
        ),
    ];
    screen.items = vec![
        place(None, "Container", "", 120., 60., 480., 360., "#343238"),
        place(
            None,
            "Text",
            "MARKET  /  01",
            160.,
            100.,
            160.,
            44.,
            "#ffdc7e",
        ),
        place(Some(art.id), "Image", "", 160., 180., 120., 120., "#f2cd65"),
        place(
            Some(key.id),
            "Button",
            "Brass key    ·    10",
            320.,
            200.,
            220.,
            60.,
            "#f2cd65",
        ),
        place(
            Some(wallet.id),
            "Progress",
            "Coins",
            320.,
            300.,
            220.,
            12.,
            "#8cccf2",
        ),
    ];
    p.entities = vec![
        world, map, player, shop, systems, inv, wallet, goods, key, food, screen, art,
    ];
    Ok(())
}

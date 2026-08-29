import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable(
  "rooms",
  {
    code: text("code").primaryKey(),
    hostPlayerId: text("host_player_id").notNull(),
    status: text("status").notNull().default("lobby"),
    phase: text("phase").notNull().default("lobby"),
    mode: text("mode").notNull(),
    totalRounds: integer("total_rounds").notNull().default(5),
    radiusMultiplier: real("radius_multiplier").notNull().default(1),
    hideCountryName: integer("hide_country_name", { mode: "boolean" }).notNull().default(false),
    currentRound: integer("current_round").notNull().default(1),
    currentPlayerIndex: integer("current_player_index").notNull().default(0),
    questionKey: text("question_key"),
    questionJson: text("question_json"),
    resultJson: text("result_json"),
    usedQuestionKeys: text("used_question_keys").notNull().default("[]"),
    revision: integer("revision").notNull().default(1),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("idx_rooms_updated_at").on(table.updatedAt),
    index("idx_rooms_status").on(table.status),
  ],
);

export const players = sqliteTable(
  "players",
  {
    id: text("id").primaryKey(),
    roomCode: text("room_code").notNull(),
    token: text("token").notNull(),
    name: text("name").notNull(),
    seat: integer("seat").notNull(),
    score: integer("score").notNull().default(0),
    lastSeen: integer("last_seen").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_players_token").on(table.token),
    uniqueIndex("idx_players_room_seat").on(table.roomCode, table.seat),
    index("idx_players_room_code").on(table.roomCode),
  ],
);

export const answers = sqliteTable(
  "answers",
  {
    id: text("id").primaryKey(),
    roomCode: text("room_code").notNull(),
    turnNumber: integer("turn_number").notNull(),
    playerId: text("player_id").notNull(),
    guessJson: text("guess_json").notNull(),
    points: integer("points").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_answers_room_turn").on(table.roomCode, table.turnNumber),
    index("idx_answers_room_code").on(table.roomCode),
  ],
);

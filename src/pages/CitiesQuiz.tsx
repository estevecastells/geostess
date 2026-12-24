import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Building2, MapPin, Trophy, Zap } from "lucide-react";
import { useEffect } from "react";

export default function CitiesQuiz() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Cities Quiz - Find Major Cities Worldwide | GeoStess";
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-secondary to-accent">
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto space-y-12">
          {/* Hero Section */}
          <section className="text-center space-y-6">
            <h1 className="text-5xl md:text-6xl font-bold text-white drop-shadow-lg">
              Cities Geography Quiz
            </h1>
            <p className="text-xl md:text-2xl text-white/90 max-w-2xl mx-auto">
              Locate major cities from around the world on an interactive map
            </p>
            <Button
              onClick={() => navigate("/?mode=cities")}
              size="lg"
              className="h-16 px-12 text-xl font-bold bg-white text-primary hover:bg-white/90 shadow-[var(--shadow-game)]"
            >
              Start Cities Quiz →
            </Button>
          </section>

          {/* Features Grid */}
          <section className="grid md:grid-cols-2 gap-6">
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Building2 className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Major World Cities</h3>
              <p className="text-muted-foreground">
                Test your knowledge of capitals, metropolises, and major cities from every continent on Earth.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Zap className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Adjustable Difficulty</h3>
              <p className="text-muted-foreground">
                Choose your challenge level with difficulty settings that adjust the scoring precision required.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Trophy className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Precision Scoring</h3>
              <p className="text-muted-foreground">
                Earn points based on how close your guess is. Master city locations to achieve high scores!
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <MapPin className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Hidden Country Mode</h3>
              <p className="text-muted-foreground">
                Enable expert mode to hide country names and make the challenge even more difficult!
              </p>
            </Card>
          </section>

          {/* SEO Content */}
          <article className="bg-card/80 backdrop-blur rounded-lg p-8 space-y-6">
            <h2 className="text-3xl font-bold">Challenge Your Urban Geography Knowledge</h2>
            <p className="text-muted-foreground">
              The Cities Geography Quiz offers a unique challenge for geography enthusiasts who want to go beyond countries 
              and test their knowledge of major urban centers worldwide. From New York to Tokyo, London to Sydney, challenge 
              yourself to locate the world's most important cities with precision.
            </p>
            
            <h3 className="text-2xl font-bold">Why Play the Cities Quiz?</h3>
            <p className="text-muted-foreground">
              Cities are the heartbeat of human civilization, and knowing where they are located helps you understand global 
              economics, culture, and history. Our cities quiz makes learning fun and interactive, helping you remember city 
              locations through engaging gameplay rather than rote memorization.
            </p>

            <h3 className="text-2xl font-bold">Difficulty Settings</h3>
            <p className="text-muted-foreground">
              Unique to the cities quiz is the adjustable difficulty slider. Beginners can use a larger scoring radius, making 
              it easier to earn points even with approximate guesses. Advanced players can increase the difficulty, requiring 
              pinpoint accuracy to achieve high scores. This makes the quiz suitable for all skill levels.
            </p>

            <h3 className="text-2xl font-bold">Learning Outcomes</h3>
            <ul className="space-y-2 text-muted-foreground list-disc list-inside">
              <li>Master the locations of major cities across all continents</li>
              <li>Understand geographical relationships between cities</li>
              <li>Improve knowledge of world capitals and economic centers</li>
              <li>Enhance spatial reasoning and map reading skills</li>
              <li>Great for students, travelers, and geography enthusiasts</li>
            </ul>

            <h3 className="text-2xl font-bold">Expert Mode Challenge</h3>
            <p className="text-muted-foreground">
              For advanced players, enable the hidden country mode where city names appear without their country. This expert 
              challenge requires deep geographical knowledge and is perfect for serious geography buffs looking to test their 
              skills to the limit.
            </p>
          </article>

          {/* CTA Section */}
          <section className="text-center py-8">
            <Card className="p-8 bg-card/80 backdrop-blur">
              <h2 className="text-3xl font-bold mb-4">Ready to Master City Locations?</h2>
              <p className="text-muted-foreground mb-6 text-lg">
                Challenge yourself with cities from every corner of the globe!
              </p>
              <Button
                onClick={() => navigate("/?mode=cities")}
                size="lg"
                className="h-14 px-10 text-lg font-bold bg-gradient-to-r from-primary to-secondary"
              >
                Play Cities Quiz Now
              </Button>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}

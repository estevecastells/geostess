import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Globe, MapPin, Trophy, Users } from "lucide-react";
import { useEffect } from "react";

export default function CountriesQuiz() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Countries Quiz - Test Your World Geography Knowledge | GeoStess";
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-secondary to-accent">
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto space-y-12">
          {/* Hero Section */}
          <section className="text-center space-y-6">
            <h1 className="text-5xl md:text-6xl font-bold text-white drop-shadow-lg">
              Countries Geography Quiz
            </h1>
            <p className="text-xl md:text-2xl text-white/90 max-w-2xl mx-auto">
              Challenge yourself to locate 200+ countries and territories on an interactive world map
            </p>
            <Button
              onClick={() => navigate("/?mode=countries")}
              size="lg"
              className="h-16 px-12 text-xl font-bold bg-white text-primary hover:bg-white/90 shadow-[var(--shadow-game)]"
            >
              Start Countries Quiz →
            </Button>
          </section>

          {/* Features Grid */}
          <section className="grid md:grid-cols-2 gap-6">
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Globe className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Interactive World Map</h3>
              <p className="text-muted-foreground">
                Click or tap directly inside the target country&apos;s borders to score 1,000 points per round.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Trophy className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Border-Accurate Scoring</h3>
              <p className="text-muted-foreground">
                Land inside the right country—or tap a microstate marker—for 1,000 points, with instant feedback after every turn.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Users className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Multiplayer Fun</h3>
              <p className="text-muted-foreground">
                Play solo or compete with up to 10 friends. Perfect for parties, classrooms, or family game nights!
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <MapPin className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">200+ Countries &amp; Territories</h3>
              <p className="text-muted-foreground">
                Test your knowledge of countries from every continent - from tiny island nations to vast territories.
              </p>
            </Card>
          </section>

          {/* SEO Content */}
          <article className="bg-card/80 backdrop-blur rounded-lg p-8 space-y-6">
            <h2 className="text-3xl font-bold">Master World Geography with Our Countries Quiz</h2>
            <p className="text-muted-foreground">
              The Countries Geography Quiz is the perfect tool for anyone looking to improve their knowledge of world geography. 
              Whether you're a student preparing for exams, a teacher looking for educational games, or simply someone who loves 
              geography, our interactive quiz provides an engaging way to learn.
            </p>
            
            <h3 className="text-2xl font-bold">How the Countries Quiz Works</h3>
            <p className="text-muted-foreground">
              Our countries quiz uses an interactive world map where you click or tap once to place your guess. Zoom and pan
              smoothly to locate even tiny island nations and microstates. Clicking inside the target country awards 1,000 points,
              and after each guess the map reveals the answer so you learn every round.
            </p>

            <h3 className="text-2xl font-bold">Educational Benefits</h3>
            <ul className="space-y-2 text-muted-foreground list-disc list-inside">
              <li>Learn the locations of all world countries through interactive gameplay</li>
              <li>Improve spatial awareness and geographical knowledge</li>
              <li>Perfect for classroom use or homeschooling geography lessons</li>
              <li>Competitive scoring system motivates continuous improvement</li>
              <li>Immediate feedback helps reinforce learning</li>
            </ul>

            <h3 className="text-2xl font-bold">Perfect for All Skill Levels</h3>
            <p className="text-muted-foreground">
              Whether you're a geography novice or an expert, the countries quiz adapts to your knowledge level. Start learning 
              the locations of major countries and gradually expand your knowledge to include smaller nations and territories. 
              The scoring system rewards both beginners and experts, making it enjoyable for everyone.
            </p>
          </article>

          {/* CTA Section */}
          <section className="text-center py-8">
            <Card className="p-8 bg-card/80 backdrop-blur">
              <h2 className="text-3xl font-bold mb-4">Ready to Test Your Geography Skills?</h2>
              <p className="text-muted-foreground mb-6 text-lg">
                Join thousands of players worldwide and start mastering country locations today!
              </p>
              <Button
                onClick={() => navigate("/?mode=countries")}
                size="lg"
                className="h-14 px-10 text-lg font-bold bg-gradient-to-r from-primary to-secondary"
              >
                Play Countries Quiz Now
              </Button>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
